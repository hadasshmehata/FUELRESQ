"""FUELRESQ FastAPI Backend — AI Support, Provider Matching, Demand Prediction, Routing & Safety."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import math
import os
import time
from collections import defaultdict
from typing import Literal

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="FUELRESQ API",
    version="0.4.1",
    description="AI-powered mobility assistance backend (Prototype: DEMO providers & SIMULATED payments).",
)

_DEFAULT_ORIGINS = "http://127.0.0.1:5173,http://localhost:5173"
_CORS_ORIGINS = [
    o.strip() for o in os.getenv("CORS_ORIGINS", _DEFAULT_ORIGINS).split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Sliding-window per-IP rate limiter
_RATE_BUCKETS: dict[str, list[float]] = defaultdict(list)


def check_rate_limit(request: Request) -> None:
    limit = int(os.getenv("RATE_LIMIT_PER_MIN", "60"))
    if limit <= 0:
        return
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    # Prune stale IP buckets periodically to prevent unbounded memory growth
    if len(_RATE_BUCKETS) > 1000:
        stale = [k for k, ts in _RATE_BUCKETS.items() if not ts or now - ts[-1] >= 60.0]
        for k in stale:
            del _RATE_BUCKETS[k]
    window = [t for t in _RATE_BUCKETS[ip] if now - t < 60.0]
    if len(window) >= limit:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Try again shortly.")
    window.append(now)
    _RATE_BUCKETS[ip] = window


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def verify_supabase_jwt(authorization: str | None = Header(default=None)) -> dict:
    """Verify Supabase HS256 JWT; fail closed in production if SUPABASE_JWT_SECRET is missing."""
    secret = os.getenv("SUPABASE_JWT_SECRET")
    app_env = os.getenv("APP_ENV", "development").lower()
    if not secret:
        if app_env == "production":
            raise HTTPException(status_code=503, detail="Authentication secret not configured")
        return {"sub": "demo-anonymous", "mode": "prototype"}

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    token = authorization.split(" ", 1)[1].strip()
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=401, detail="Malformed JWT")
    header_b64, payload_b64, sig_b64 = parts
    try:
        header = json.loads(_b64url_decode(header_b64))
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid token header") from exc
    if header.get("alg") != "HS256":
        raise HTTPException(status_code=401, detail="Unsupported JWT algorithm")
    expected_sig = hmac.new(
        secret.encode("utf-8"),
        f"{header_b64}.{payload_b64}".encode("utf-8"),
        hashlib.sha256,
    ).digest()
    if not hmac.compare_digest(expected_sig, _b64url_decode(sig_b64)):
        raise HTTPException(status_code=401, detail="Invalid token signature")
    try:
        payload = json.loads(_b64url_decode(payload_b64))
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid token payload") from exc
    if payload.get("exp") is None:
        raise HTTPException(status_code=401, detail="Token missing expiration")
    if float(payload["exp"]) < time.time():
        raise HTTPException(status_code=401, detail="Token expired")
    expected_iss = os.getenv("SUPABASE_JWT_ISS")
    expected_aud = os.getenv("SUPABASE_JWT_AUD")
    if app_env == "production" and (not expected_iss or not expected_aud):
        raise HTTPException(status_code=503, detail="JWT issuer/audience not configured")
    if expected_iss and payload.get("iss") != expected_iss:
        raise HTTPException(status_code=401, detail="Invalid token issuer")
    if expected_aud and payload.get("aud") != expected_aud:
        raise HTTPException(status_code=401, detail="Invalid token audience")
    return payload


class SupportRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    language: str = Field(default="en", min_length=2, max_length=16)


class ProviderCandidate(BaseModel):
    id: str
    name: str
    lat: float
    lng: float
    services: list[str]
    verified: bool
    available: bool
    service_radius_m: int = Field(default=10000, gt=0)
    is_demo: bool = True


class MatchRequest(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    service: Literal["petrol", "diesel", "breakdown", "tyre", "battery", "towing"]
    candidates: list[ProviderCandidate] = Field(default_factory=list)


class RouteRequest(BaseModel):
    from_lat: float = Field(..., ge=-90, le=90)
    from_lng: float = Field(..., ge=-180, le=180)
    to_lat: float = Field(..., ge=-90, le=90)
    to_lng: float = Field(..., ge=-180, le=180)


class EmergencyAdviceRequest(BaseModel):
    problem: Literal["out_of_fuel", "tyre", "battery", "breakdown", "unsafe_location"]
    language: str = Field(default="en", min_length=2, max_length=16)


class PricingQuoteRequest(BaseModel):
    service: Literal["petrol", "diesel", "breakdown", "tyre", "battery", "towing"]
    litres: float | None = Field(default=None, gt=0, le=50)


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6_371_000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


@app.get("/health")
def health():
    return {
        "status": "ok",
        "prototype_mode": True,
        "auth_enforced": bool(os.getenv("SUPABASE_JWT_SECRET")),
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
    }


@app.post("/api/ai/support", dependencies=[Depends(check_rate_limit), Depends(verify_supabase_jwt)])
async def ai_support(req: SupportRequest):
    """Multilingual AI customer support with Gemini API when configured, else deterministic fallback."""
    api_key = os.getenv("GEMINI_API_KEY")
    if api_key:
        prompt = (
            f"You are FUELRESQ Support (India). Reply concisely in language '{req.language}'. "
            "Remind users that fuel delivery in this prototype is simulated and never replace 112.\n"
            f"User: {req.message}"
        )
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{os.getenv('GEMINI_MODEL', 'gemini-3.8-flash')}:generateContent"
        )
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    url,
                    headers={"x-goog-api-key": api_key},
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return {"reply": text, "source": "gemini", "language": req.language}
        except Exception:
            pass

    lower = req.message.lower()
    if req.language == "hi":
        reply = (
            "FUELRESQ सहायता: ईंधन (पेट्रोल/डीज़ल) या रोडसाइड मदद के लिए होम से सेवा चुनें। "
            "आपात स्थिति में कृपया 112 पर कॉल करें। (सिम्युलेटेड प्रोटोटाइप)"
        )
    elif req.language == "te":
        reply = (
            "FUELRESQ సహాయం: ఇంధనం (పెట్రోల్/డీజిల్) లేదా రోడ్‌సైడ్ సహాయం కోసం హోమ్ నుండి సేవను ఎంచుకోండి. "
            "అత్యవసర పరిస్థితిలో 112 కు కాల్ చేయండి. (సిమ్యులేటెడ్ ప్రోటోటైప్)"
        )
    elif "sos" in lower or "unsafe" in lower or "emergency" in lower:
        reply = (
            "If you are in immediate danger, please dial 112 (official emergency services in India). "
            "You can also use FUELRESQ SAFE to notify your trusted contacts."
        )
    elif "fuel" in lower or "petrol" in lower or "diesel" in lower:
        reply = (
            "Open 'Fuel Assist' to request Petrol or Diesel (recommended 5 L to reach the nearest station). "
            "All providers in this prototype are DEMO."
        )
    else:
        reply = (
            "Welcome to FUELRESQ! Choose Fuel Assist or Roadside Assistance from the homepage, "
            "or open FUELRESQ SAFE for trusted-contact alerts."
        )
    return {"reply": reply, "source": "deterministic_fallback", "language": req.language}


@app.post("/api/ai/match-provider", dependencies=[Depends(check_rate_limit), Depends(verify_supabase_jwt)])
def match_provider(req: MatchRequest):
    """Intelligent provider matching: filters by verified, available, service, and service_radius_m.
    In production, untrusted frontend candidates claiming is_demo=False are rejected until DB lookup is wired."""
    app_env = os.getenv("APP_ENV", "development").lower()
    eligible = []
    for p in req.candidates:
        if app_env == "production" and not p.is_demo:
            continue
        if not (p.verified and p.available and req.service in p.services):
            continue
        dist_m = haversine_m(req.lat, req.lng, p.lat, p.lng)
        if dist_m <= p.service_radius_m:
            eligible.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "distance_m": round(dist_m, 1),
                    "is_demo": p.is_demo,
                    "eta_min_low": max(5, round(dist_m / 450)),
                    "eta_min_high": max(9, round(dist_m / 280)),
                }
            )
    eligible.sort(key=lambda x: x["distance_m"])
    if not eligible:
        return {
            "matched": None,
            "alternatives": ["roadside_assistance", "official_emergency_112"]
            if req.service in ("petrol", "diesel")
            else ["official_emergency_112"],
            "message": "No verified available provider within service radius.",
        }
    return {"matched": eligible[0], "candidates_count": len(eligible)}


@app.get("/api/ai/demand-prediction", dependencies=[Depends(check_rate_limit), Depends(verify_supabase_jwt)])
def demand_prediction(zone: str = "hyderabad-demo"):
    """Simulated hourly fuel & roadside demand forecast."""
    return {
        "zone": zone,
        "simulated": True,
        "series": [
            {"hour": "06:00", "fuel": 18, "roadside": 9},
            {"hour": "09:00", "fuel": 42, "roadside": 21},
            {"hour": "12:00", "fuel": 36, "roadside": 17},
            {"hour": "15:00", "fuel": 29, "roadside": 24},
            {"hour": "18:00", "fuel": 58, "roadside": 31},
            {"hour": "21:00", "fuel": 47, "roadside": 19},
        ],
    }


@app.post("/api/ai/route-eta", dependencies=[Depends(check_rate_limit), Depends(verify_supabase_jwt)])
async def route_eta(req: RouteRequest):
    """Route & ETA estimation with OSRM (public demo) + clear uncertainty range."""
    dist_m = haversine_m(req.from_lat, req.from_lng, req.to_lat, req.to_lng)
    osrm_url = (
        f"https://router.project-osrm.org/route/v1/driving/"
        f"{req.from_lng},{req.from_lat};{req.to_lng},{req.to_lat}?overview=false"
    )
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.get(osrm_url)
            if resp.status_code == 200:
                data = resp.json()
                route = data["routes"][0]
                dur_min = max(3, round(route["duration"] / 60))
                return {
                    "distance_m": round(route["distance"], 1),
                    "eta_min_low": dur_min,
                    "eta_min_high": dur_min + 6,
                    "uncertainty_note": "Traffic and road conditions may vary (+/- 6 min).",
                    "source": "osrm",
                }
    except Exception:
        pass

    est_min = max(4, round(dist_m / 350))
    return {
        "distance_m": round(dist_m, 1),
        "eta_min_low": est_min,
        "eta_min_high": est_min + 7,
        "uncertainty_note": "Estimated from straight-line distance (+/- 7 min).",
        "source": "haversine_fallback",
    }


@app.post("/api/ai/emergency-advice", dependencies=[Depends(check_rate_limit), Depends(verify_supabase_jwt)])
def emergency_advice(req: EmergencyAdviceRequest):
    """Problem-specific emergency guidance (never replaces official 112)."""
    advice_map = {
        "out_of_fuel": "Pull over safely, turn on hazard lights, and request 5 L Fuel Assist or towing to the nearest station.",
        "tyre": "Engage handbrake on level ground, turn on hazard lights, and request Tyre Assistance.",
        "battery": "Avoid repeated cranking; request Battery Jumpstart assistance.",
        "breakdown": "Stay visible with hazard lights on and request Vehicle Breakdown inspection.",
        "unsafe_location": "If you feel unsafe, dial 112 immediately and enable FUELRESQ SAFE trusted-contact sharing.",
    }
    return {
        "problem": req.problem,
        "guidance": advice_map[req.problem],
        "official_emergency_number": "112",
        "disclaimer": "AI guidance does not replace official emergency services.",
    }


@app.post("/api/pricing/quote", dependencies=[Depends(check_rate_limit), Depends(verify_supabase_jwt)])
def pricing_quote(req: PricingQuoteRequest):
    """Estimated pricing breakdown (clearly marked simulated_estimate until live OMC feed)."""
    now = int(time.time())
    if req.service in ("petrol", "diesel"):
        if req.litres is None:
            raise HTTPException(status_code=422, detail="litres required for fuel quote")
        unit = 105.0 if req.service == "petrol" else 94.0
        base = round(unit * req.litres, 2)
        delivery_fee = 49.0
    else:
        unit = 0.0
        base = 350.0
        delivery_fee = 49.0
    tax = round(delivery_fee * 0.18, 2)
    return {
        "service": req.service,
        "litres": req.litres,
        "unit_price_inr": unit,
        "base_amount_inr": base,
        "delivery_fee_inr": delivery_fee,
        "tax_inr": tax,
        "total_inr": round(base + delivery_fee + tax, 2),
        "price_source": "simulated_estimate",
        "updated_at_epoch": now,
        "expires_at_epoch": now + 600,
    }
