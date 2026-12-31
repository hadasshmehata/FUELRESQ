# FUELRESQ — Fuel at Your Door. Help on Your Way.

**Prototype only.** All providers are `DEMO` and payments are `SIMULATED`. Real fuel delivery remains disabled pending regulatory approvals (PESO and authorized oil marketing partnerships). In-app SOS alerts do **not** replace official emergency services (**Dial 112 in India**).

## Architecture
- **`supabase/`** — PostgreSQL + PostGIS schema, RLS, `SECURITY DEFINER` RPCs, audit triggers (`0001_init.sql` → `0010_fourth_audit_security_and_rpcs.sql`), and SQL/concurrency test suite.
- **`backend/`** — Python 3.12 + FastAPI (`app/main.py`) with HS256 Supabase JWT verification, per-IP rate limiting, configurable `CORS_ORIGINS`, pricing quote estimator, multilingual AI support (Gemini API + deterministic fallback), provider matching, simulated demand prediction, OSRM route/ETA estimation, and emergency guidance.
- **`frontend/`** — React + Vite + TypeScript + Tailwind CSS + Framer Motion + Leaflet/OpenStreetMap + React Router page-by-page application (`/` homepage, `/login`, `/fuel`, `/roadside`, `/track`, `/profile`, `/safe/*`, `/supplier/*`, `/partner/*`, `/admin/*`).

## Database Setup (`supabase/`)
### Fresh Install
1. Create a **new, separate** Supabase project (Mumbai region).
2. SQL Editor: run `0001_init.sql`, `0002_hardening.sql`, `0003_audit.sql`, `0004_audit_fixes.sql`, `0005_app_integration.sql`, `0006_full_lifecycle.sql`, `0007_cod_and_hardening.sql`, `0008_second_audit_fixes.sql`, `0009_third_audit_full_persistence.sql`, `0010_fourth_audit_security_and_rpcs.sql`, and `0011_server_quote.sql` in order, each once. Not sure which you have? Run `supabase/diagnose.sql`, then only the MISSING ones.
3. Authentication > Users > Add demo users (`customer@`, `bunk@`, `delivery@`, `mechanic@`, `admin@demo.test`) with strong, different passwords. Never commit passwords.
4. SQL Editor: run `supabase/seed.sql`. Verify `select * from nearby_providers_geo(17.385, 78.4867, 'petrol');` returns **DEMO Fuel Point (not real)**.

### Upgrade Existing Database
1. Back up the database.
2. Run `supabase/preflight.sql` (must report `0` for non-demo providers, missing owners, and FR-05 text violations).
3. Run only the migrations not yet applied (`0002_hardening.sql` → `0003_audit.sql` → `0004_audit_fixes.sql` → `0005_app_integration.sql` → `0006_full_lifecycle.sql` → `0007_cod_and_hardening.sql` → `0008_second_audit_fixes.sql` → `0009_third_audit_full_persistence.sql` → `0010_fourth_audit_security_and_rpcs.sql`).

### Database RPC Workflow (`supabase.rpc`)
| Step | Function | Who |
|---|---|---|
| Discover | `nearby_providers_geo` | customer |
| Create | insert into `requests` with `provider_id` | customer |
| Route | `route_request` | customer, or admin |
| Availability | `set_availability` | bunk worker or mechanic |
| Release stuck | `admin_release` | admin |
| Accept / Assign | `accept_request`, `assign_request` | provider manager (admin can assign) |
| Progress / Cancel | `update_request_status`, `cancel_request` | assigned worker / customer |
| History (non-PII) | `provider_request_history` | provider staff |
| Roles / Verify | `admin_set_role`, `admin_set_verified` | admin |

### Local Docker Test Suite
```sh
sh supabase/tests/run.sh
```
`run.sh` creates and drops local `fr_fresh` and `fr_upgrade` databases and refuses to run if `PGHOST` is non-local. Never run `supabase/tests/` against a live Supabase project.

## Keys & Security
- Frontend uses **only** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `frontend/.env.example`). Never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in frontend code or Git.
- Backend (`backend/`) reads `APP_ENV`, `SUPABASE_JWT_SECRET`, `SUPABASE_JWT_ISS`, `SUPABASE_JWT_AUD`, `GEMINI_API_KEY`, and `RATE_LIMIT_PER_MIN`. When `APP_ENV=production`, protected endpoints **fail closed (HTTP 503)** if `SUPABASE_JWT_SECRET` is missing.

## Local Development & Testing
- **Frontend:**
  ```sh
  cd frontend && npm install && npm test && npm run build && npm run dev
  ```
- **Backend:**
  ```sh
  cd backend && python -m venv .venv && .\.venv\Scripts\python.exe -m pip install -r requirements.txt
  .\.venv\Scripts\python.exe -m pytest -v
  .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
  ```

## Zero-Budget Free-Tier Deployment
- **Database & Auth:** Supabase Free Tier (500 MB DB, 50K MAUs).
- **Frontend:** Vercel or Cloudflare Pages Free Tier (`frontend/dist`).
- **Backend:** Render or Fly.io Free Tier (`uvicorn app.main:app`).
- **Maps & Routing:** OpenStreetMap tiles + OSRM public demo server (rate-limited; replace with self-hosted/paid routing for production).
