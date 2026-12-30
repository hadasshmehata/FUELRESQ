# FUELRESQ — Pilot Preparation & Launch Readiness Runbook

**Status:** Controlled Prototype / Staging Pilot Preparation  
**Rule:** Real fuel fulfilment and real payment processing remain **disabled** until PESO / OMC regulatory approvals, authorized supplier agreements, and verified payment gateway credentials are in place.

---

## 1. Staging Database Setup (Supabase Free Tier — Mumbai `ap-south-1`)
1. Create a **separate** staging Supabase project (`500 MB` DB, `50,000` MAUs on Free Tier).
2. In **SQL Editor**, execute migrations in strict order:
   - `0001_init.sql` → `0002_hardening.sql` → `0003_audit.sql` → `0004_audit_fixes.sql` → `0005_app_integration.sql` → `0006_full_lifecycle.sql` → `0007_cod_and_hardening.sql` → `0008_second_audit_fixes.sql` → `0009_third_audit_full_persistence.sql` → `0010_fourth_audit_security_and_rpcs.sql`
3. In **Authentication → Users**, create separate staging accounts for each role (`customer`, `bunk_worker`, `delivery`, `mechanic`, `admin`) with strong unique passwords.
4. Run `supabase/seed.sql` and verify `select * from nearby_providers_geo(17.385, 78.4867, 'petrol');` returns **DEMO Fuel Point (not real)**.
5. **Never** run `supabase/tests/run.sh` against a live or staging Supabase project (`run.sh` is for isolated local PostgreSQL/PostGIS only).

---

## 2. Backend Staging Configuration (`backend/`)
Deploy `uvicorn app.main:app --host 0.0.0.0 --port $PORT` on **Render** or **Fly.io** Free Tier using `backend/.env.example`:
- `APP_ENV=production` (enforces fail-closed `503` if JWT secret/issuer/audience are missing)
- `SUPABASE_JWT_SECRET`, `SUPABASE_JWT_ISS`, `SUPABASE_JWT_AUD`
- `CORS_ORIGINS=https://your-frontend-domain.vercel.app`
- `GEMINI_API_KEY` (server-side only; falls back to deterministic EN/HI/TE responses if unavailable)
- `RATE_LIMIT_PER_MIN=60`

---

## 3. Frontend Staging Configuration (`frontend/`)
Deploy `frontend/dist` (`npm run build`) on **Vercel** or **Cloudflare Pages** Free Tier using `frontend/.env.example`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (never `SUPABASE_SERVICE_ROLE_KEY`)
- `VITE_API_URL` (pointing to staging FastAPI URL)

---

## 4. Zero-Budget Free-Tier Limits & External Dependencies

| Component | Free-Tier Provider | Free Limits | Required External Credentials / Approvals |
|---|---|---|---|
| **Database & Auth** | Supabase Free | 500 MB DB, 50K MAUs, pauses after 7 days inactivity | Supabase Project URL, Anon Key, JWT Secret |
| **Frontend Hosting** | Vercel / Cloudflare Pages | Unlimited static deploys (non-commercial / hobby limits) | GitHub repo connection |
| **Backend Hosting** | Render / Fly.io Free | Cold starts on Render free tier | Backend env vars (`APP_ENV`, JWT, Gemini) |
| **Maps & Routing** | OpenStreetMap + OSRM public demo | Rate-limited; no SLA | Self-hosted OSRM or paid routing API for production |
| **AI Support** | Gemini API Free Tier | RPM / TPM quotas | `GEMINI_API_KEY` |
| **Payments (Post-Pilot)** | Razorpay / Cashfree | Transaction fees (~2%) | Merchant KYC + webhook signing secret |
| **SMS / Push SOS (Post-Pilot)** | MSG91 / Twilio / FCM | Per-SMS cost | DLT registration (India) + API key |
| **Real Fuel Fulfilment** | Regulated | N/A | PESO licensing + OMC / authorized operator agreements |

---

## 5. Pre-Pilot Smoke Checklist
- [ ] `GET /health` returns `{"status":"ok","prototype_mode":true,"auth_enforced":true}`
- [ ] Unauthenticated call to `/api/ai/support` returns HTTP `401`
- [ ] Customer login, vehicle CRUD, fuel/roadside request creation, and `/track` refresh recovery succeed
- [ ] COD lifecycle (`pending` → provider accept → partner complete → `confirm_cod_payment` → `paid`) reflects identically in Customer, Supplier, Partner, and Admin views
- [ ] SAFE SOS logs alert without falsely claiming SMS delivery; `/safe/share/:token` shows active/expired status with zero PII
- [ ] Admin non-admin access is blocked server-side (`insufficient_privilege`)
