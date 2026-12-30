# FUELRESQ, Phase 1: database and security

**Prototype only.** All providers are DEMO and payments are simulated. Nothing dispatches fuel or help.
Real fuel operations need authorised providers and regulatory approval (PESO and others).

## Set up
1. Create a **new, separate** Supabase project (Mumbai region) for development.
2. SQL Editor: run `supabase/migrations/0001_init.sql`, then `0002_hardening.sql`, then `0003_audit.sql`, each once.
   On an existing database, back it up, run `supabase/preflight.sql` first, then only the migrations not yet run.
3. Authentication > Users > Add user: customer@, bunk@, delivery@, mechanic@, admin@ (all `demo.test`).
   Use strong, different passwords. Never commit them.
4. SQL Editor: run `supabase/seed.sql`. The last result must list five accounts and roles.

## Check
`select * from nearby_providers(17.385, 78.4867, 'petrol');` shows **DEMO Fuel Point (not real)**.
If you ran the old seed earlier, you may see a second, older demo entry.

## Keys
Apps use only the project URL and the publishable (anon) key. Never put the secret or
service-role key in web or mobile code, `NEXT_PUBLIC_*` / `EXPO_PUBLIC_*` variables or Git.

## Request workflow (call with `supabase.rpc`)
| Step | Function | Who |
|---|---|---|
| Create | insert into `requests` with `provider_id` | customer |
| Choose or change provider while submitted | `route_request` | that customer, or admin |
| Open or close for new jobs | `set_availability` | bunk worker or mechanic |
| Return a stuck request to the queue | `admin_release` | admin |
| Accept | `accept_request` | that provider's bunk worker (fuel) or mechanic (roadside) |
| Assign | `assign_request` | same manager, or admin |
| Progress to completed | `update_request_status` | assigned delivery person or mechanic |
| Cancel | `cancel_request` | customer, before travel starts |
| Roles, verification | `admin_set_role`, `admin_set_verified` | admin |

## Quantity limit
There is no built-in litre cap. `service_limits` holds one only when you have a real source.
Any screen must label DEMO providers and must not show them as authorised.

## Local tests (optional, needs PostgreSQL with PostGIS)
`sh supabase/tests/run.sh` creates and deletes `fr_fresh` and `fr_upgrade` databases.
Never run anything in `supabase/tests/` on a Supabase project.

## Old requests without a quantity
`0003` marks them `legacy_quantity = true` and leaves the quantity empty. They cannot be accepted;
the customer can cancel them and create a new one. Admins cannot read trusted contacts.
