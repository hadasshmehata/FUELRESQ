import base64
import hashlib
import hmac
import json
import time
from fastapi.testclient import TestClient
from app.main import _RATE_BUCKETS, app

client = TestClient(app)


def _make_hs256_jwt(secret: str, sub: str = "user-123", exp_offset: int = 300) -> str:
    header = base64.urlsafe_b64encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode()).rstrip(b"=").decode()
    payload = (
        base64.urlsafe_b64encode(json.dumps({"sub": sub, "exp": int(time.time()) + exp_offset}).encode())
        .rstrip(b"=")
        .decode()
    )
    sig = base64.urlsafe_b64encode(
        hmac.new(secret.encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest()
    ).rstrip(b"=").decode()
    return f"{header}.{payload}.{sig}"


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["prototype_mode"] is True


def test_ai_support_multilingual_fallback():
    r = client.post("/api/ai/support", json={"message": "I need petrol", "language": "en"})
    assert r.status_code == 200
    assert "DEMO" in r.json()["reply"]

    r_hi = client.post("/api/ai/support", json={"message": "मदद", "language": "hi"})
    assert r_hi.status_code == 200
    assert "112" in r_hi.json()["reply"]

    r_te = client.post("/api/ai/support", json={"message": "సహాయం", "language": "te"})
    assert r_te.status_code == 200
    assert "112" in r_te.json()["reply"]


def test_match_provider_respects_radius_and_verification():
    candidates = [
        {
            "id": "p1",
            "name": "DEMO Fuel Point (not real)",
            "lat": 17.385,
            "lng": 78.4867,
            "services": ["petrol"],
            "verified": True,
            "available": True,
            "service_radius_m": 10000,
            "is_demo": True,
        },
        {
            "id": "p2",
            "name": "DEMO Unverified",
            "lat": 17.385,
            "lng": 78.4867,
            "services": ["petrol"],
            "verified": False,
            "available": True,
            "service_radius_m": 10000,
            "is_demo": True,
        },
    ]
    ok = client.post(
        "/api/ai/match-provider",
        json={"lat": 17.38, "lng": 78.48, "service": "petrol", "candidates": candidates},
    )
    assert ok.status_code == 200
    assert ok.json()["matched"]["id"] == "p1"

    far = client.post(
        "/api/ai/match-provider",
        json={"lat": 17.0, "lng": 78.0, "service": "petrol", "candidates": candidates},
    )
    assert far.status_code == 200
    assert far.json()["matched"] is None
    assert "official_emergency_112" in far.json()["alternatives"]


def test_jwt_enforcement_and_rate_limit(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "test-secret-key")
    monkeypatch.setenv("RATE_LIMIT_PER_MIN", "4")

    unauth = client.post("/api/ai/support", json={"message": "hello", "language": "en"})
    assert unauth.status_code == 401

    bad = client.post(
        "/api/ai/support",
        headers={"Authorization": "Bearer invalid.token.here"},
        json={"message": "hello", "language": "en"},
    )
    assert bad.status_code == 401

    none_alg = base64.urlsafe_b64encode(json.dumps({"alg": "none"}).encode()).rstrip(b"=").decode()
    none_pay = base64.urlsafe_b64encode(json.dumps({"sub": "x"}).encode()).rstrip(b"=").decode()
    bad_alg = client.post(
        "/api/ai/support",
        headers={"Authorization": f"Bearer {none_alg}.{none_pay}.sig"},
        json={"message": "hello", "language": "en"},
    )
    assert bad_alg.status_code == 401

    token = _make_hs256_jwt("test-secret-key")
    ok = client.post(
        "/api/ai/support",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "hello", "language": "en"},
    )
    assert ok.status_code == 200

    limited = client.post(
        "/api/ai/support",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "hello", "language": "en"},
    )
    assert limited.status_code == 429
    _RATE_BUCKETS.clear()


def test_pricing_quote():
    q = client.post("/api/pricing/quote", json={"service": "petrol", "litres": 5})
    assert q.status_code == 200
    assert q.json()["price_source"] == "simulated_estimate"
    assert q.json()["total_inr"] > 0


def test_production_fail_closed(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("SUPABASE_JWT_SECRET", raising=False)
    r = client.post("/api/ai/support", json={"message": "hello", "language": "en"})
    assert r.status_code == 503


def test_jwt_requires_exp_iss_aud_in_production(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "prod-secret")
    monkeypatch.delenv("SUPABASE_JWT_ISS", raising=False)
    monkeypatch.delenv("SUPABASE_JWT_AUD", raising=False)
    tok = _make_hs256_jwt("prod-secret")
    # Missing iss/aud config in production -> 503
    r = client.post(
        "/api/ai/support",
        headers={"Authorization": f"Bearer {tok}"},
        json={"message": "hello", "language": "en"},
    )
    assert r.status_code == 503

    monkeypatch.setenv("SUPABASE_JWT_ISS", "https://example.supabase.co/auth/v1")
    monkeypatch.setenv("SUPABASE_JWT_AUD", "authenticated")
    # Token missing iss/aud -> 401
    r2 = client.post(
        "/api/ai/support",
        headers={"Authorization": f"Bearer {tok}"},
        json={"message": "hello", "language": "en"},
    )
    assert r2.status_code == 401

    # Token missing exp -> 401
    header = base64.urlsafe_b64encode(json.dumps({"alg": "HS256"}).encode()).rstrip(b"=").decode()
    payload = base64.urlsafe_b64encode(
        json.dumps({"sub": "u1", "iss": "https://example.supabase.co/auth/v1", "aud": "authenticated"}).encode()
    ).rstrip(b"=").decode()
    sig = base64.urlsafe_b64encode(
        hmac.new(b"prod-secret", f"{header}.{payload}".encode(), hashlib.sha256).digest()
    ).rstrip(b"=").decode()
    r3 = client.post(
        "/api/ai/support",
        headers={"Authorization": f"Bearer {header}.{payload}.{sig}"},
        json={"message": "hello", "language": "en"},
    )
    assert r3.status_code == 401
    _RATE_BUCKETS.clear()


def test_production_match_provider_rejects_untrusted_non_demo(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "prod-secret")
    monkeypatch.setenv("SUPABASE_JWT_ISS", "https://example.supabase.co/auth/v1")
    monkeypatch.setenv("SUPABASE_JWT_AUD", "authenticated")
    header = base64.urlsafe_b64encode(json.dumps({"alg": "HS256"}).encode()).rstrip(b"=").decode()
    payload = base64.urlsafe_b64encode(
        json.dumps({
            "sub": "u1",
            "exp": int(time.time()) + 300,
            "iss": "https://example.supabase.co/auth/v1",
            "aud": "authenticated",
        }).encode()
    ).rstrip(b"=").decode()
    sig = base64.urlsafe_b64encode(
        hmac.new(b"prod-secret", f"{header}.{payload}".encode(), hashlib.sha256).digest()
    ).rstrip(b"=").decode()
    tok = f"{header}.{payload}.{sig}"
    res = client.post(
        "/api/ai/match-provider",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "lat": 17.38,
            "lng": 78.48,
            "service": "petrol",
            "candidates": [
                {
                    "id": "fake-real",
                    "name": "Unverified Real Claim",
                    "lat": 17.385,
                    "lng": 78.4867,
                    "services": ["petrol"],
                    "verified": True,
                    "available": True,
                    "service_radius_m": 10000,
                    "is_demo": False,
                }
            ],
        },
    )
    assert res.status_code == 200
    assert res.json()["matched"] is None
    _RATE_BUCKETS.clear()
