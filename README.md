# FUELRESQ — Fuel at Your Door. Help on Your Way.

**Prototype only.** All providers are `DEMO` and payments are `SIMULATED`. Real fuel delivery remains disabled pending regulatory approvals (PESO and authorized oil marketing partnerships). In-app SOS alerts do **not** replace official emergency services (**Dial 112 in India**).

## Architecture
- **`supabase/`** — PostgreSQL + PostGIS schema, RLS, `SECURITY DEFINER` RPCs, audit triggers (`0001_init.sql` → `0005_app_integration.sql`), and SQL/concurrency test suite.
- **`backend/`** — Python 3.12 + FastAPI (`app/main.py`) with HS256 Supabase JWT verification, per-IP rate limiting, multilingual AI support (Gemini API + deterministic fallback), provider matching, simulated demand prediction, OSRM route/ETA estimation, and emergency guidance.
- **`frontend/`** — React + Vite + TypeScript + Tailwind CSS + Framer Motion + Leaflet/OpenStreetMap + React Router page-by-page application (`/` homepage, `/login`, `/fuel`, `/roadside`, `/track`, `/profile`, `/safe/*`, `/supplier/*`, `/partner/*`, `/admin/*`).

## Database Setup (`supabase/`)
1. Create a **new, separate** Supabase project (Mumbai region).
2. SQL Editor: run `0001_init.sql`, `0002_hardening.sql`, `0003_audit.sql`, `0004_audit_fixes.sql`, and `0005_app_integration.sql` in order. (On an existing DB, run `supabase/preflight.sql` first.)
3. Authentication > Users > Add demo users (`customer@`, `bunk@`, `delivery@`, `mechanic@`, `admin@demo.test`), then run `supabase/seed.sql`.
4. **Local Docker Test Suite:**
   ```sh
   sh supabase/tests/run.sh
   ```
   *(Never run `supabase/tests/` against a live Supabase project.)*

## Keys & Security
- Frontend uses **only** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `frontend/.env.example`). Never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in frontend code or Git.
- Backend (`backend/`) reads optional `SUPABASE_JWT_SECRET`, `GEMINI_API_KEY`, and `RATE_LIMIT_PER_MIN`.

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
