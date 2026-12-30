from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["prototype_mode"] is True


def test_ai_support_fallback():
    r = client.post("/api/ai/support", json={"message": "I need petrol", "language": "en"})
    assert r.status_code == 200
    assert "DEMO" in r.json()["reply"]

    r_hi = client.post("/api/ai/support", json={"message": "मदद", "language": "hi"})
    assert r_hi.status_code == 200
    assert "112" in r_hi.json()["reply"]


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


def test_demand_and_emergency_advice():
    d = client.get("/api/ai/demand-prediction")
    assert d.status_code == 200
    assert d.json()["simulated"] is True
    assert len(d.json()["series"]) == 6

    e = client.post("/api/ai/emergency-advice", json={"problem": "unsafe_location", "language": "en"})
    assert e.status_code == 200
    assert e.json()["official_emergency_number"] == "112"
