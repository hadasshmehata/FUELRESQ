# FUELRESQ — India Launch & Rollout Plan

**Vision:** Fuel at Your Door. Help on Your Way.  
**Initial Market:** India (Tier-1 Urban & Highway Corridors)  
**Compliance Principle:** Never activate regulated petroleum delivery or live financial transactions without verified legal authorizations, partner contracts, and gateway KYC.

---

## 1. Phased Rollout Roadmap

### Stage A — Closed Staging Pilot (Current Zero-Budget Phase)
- **Scope:** Internal & invite-only testing of Customer App, SAFE, Supplier Portal, Partner App, and Admin Dashboard using `DEMO` providers and `SIMULATED` payments (`UPI`, `Card`, `COD`).
- **Infrastructure:** Supabase Free Tier (Mumbai), Vercel / Cloudflare Pages Free Tier (Frontend), Render / Fly.io Free Tier (Backend), OpenStreetMap + OSRM.
- **Exit Criteria:** Zero critical security/RLS defects, 100% SQL/pytest/Vitest pass rate, verified staging smoke checklist (`docs/PILOT_PREPARATION.md`).

### Stage B — Commercial Launch Wave 1: Roadside Assistance + FUELRESQ SAFE
- **Why Roadside + SAFE First:** Mechanical breakdown, flat tyre, battery jumpstart, towing, and consent-based safety/trusted-contact workflows do not require petroleum storage/transport licensing—enabling immediate real-world revenue and trust building while fuel licensing completes.
- **Target Corridors:** High-density commuter & outer-ring highway corridors in Launch City #1 (e.g., Hyderabad ORR / Bengaluru IT corridors).
- **Integrations Required:**
  - Verified mechanic & towing partner onboarding (`admin_set_verified = true`, `is_demo = false`).
  - Razorpay / Cashfree merchant account + server-side webhook signature verification (replacing simulated UPI/Card).
  - DLT-registered SMS + FCM Push gateway for confirmed trusted-contact SOS delivery.

### Stage C — Commercial Launch Wave 2: Authorized Fuel Assist
- **Regulatory Gate:** Activated **only** after PESO compliance review and signed operating agreements with authorized Oil Marketing Company (OMC) dealers / licensed mobile fuel dispensers.
- **Guardrails:** Real fuel orders enabled per-city and per-provider only when `providers.verified = true`, `is_demo = false`, and `service_radius_m` is enforced server-side.

### Stage D — Ecosystem Expansion (Module D)
- **B2B & Fleet:** Corporate fleet accounts, commercial logistics partnerships, scheduled bulk roadside/fuel support.
- **EV & Alternative Energy:** Mobile EV boost-charging partners integrated under the existing `service_type` and `provider_services` schema.

---

## 2. Revenue Streams (Architecture-Ready)
1. **Customer Service Fee:** Transparent delivery/visit fee + applicable GST (`pricing.ts` breakdown).
2. **Partner Commission:** Configurable platform fee on completed Roadside and authorized Fuel orders.
3. **Consumer & Family Subscriptions:** Annual/monthly roadside + SAFE priority plans (with dedicated solo-traveller safety features).
4. **B2B Fleet Plans:** Per-vehicle monthly SLA plans for taxi, commercial, and logistics operators.

---

## 3. Infrastructure Scaling Triggers (₹0 → Paid)

| Trigger | Upgrade Action |
|---|---|
| > 50,000 MAUs or > 500 MB DB | Upgrade Supabase Free → Pro (\$25/mo) |
| Backend cold-start latency impacts live dispatch | Upgrade Render/Fly.io to always-on instance |
| OSRM public demo rate-limiting | Self-host OSRM India extract or switch to commercial routing API |
| Gemini Free Tier RPM/TPM saturation | Enable paid Gemini API billing with server-side rate limits |

---

## 4. Operational & Safety SOPs
- **Emergency Boundary:** In-app SOS never replaces India's **112** emergency helpline; every SOS screen keeps `tel:112` one tap away.
- **Auditability:** All role changes, provider verifications, complaint resolutions, and COD confirmations are recorded in `audit_logs` and reviewed by Admin operations.
- **Data Privacy:** Trusted contacts (`trusted_contacts`) remain strictly private to the customer; public journey-share links (`/safe/share/:token`) expose only active/expiry status with zero PII.
