#!/bin/sh
# Usage (local PostgreSQL + PostGIS, as a superuser): sh supabase/tests/run.sh
set -e
case "${PGHOST:-localhost}" in
  localhost|127.0.0.1|::1) ;;
  *) echo "Refusing to run destructive tests against non-local PGHOST=$PGHOST" >&2; exit 1 ;;
esac
for db in fr_fresh fr_upgrade; do dropdb --if-exists $db; createdb $db; done
P="psql -q -v ON_ERROR_STOP=1"
echo "== fresh install =="
$P -d fr_fresh -f supabase/tests/stub.sql -f supabase/migrations/0001_init.sql -f supabase/migrations/0002_hardening.sql -f supabase/migrations/0003_audit.sql -f supabase/migrations/0004_audit_fixes.sql -f supabase/migrations/0005_app_integration.sql -f supabase/migrations/0006_full_lifecycle.sql -f supabase/migrations/0007_cod_and_hardening.sql -f supabase/migrations/0008_second_audit_fixes.sql -f supabase/migrations/0009_third_audit_full_persistence.sql -f supabase/migrations/0010_fourth_audit_security_and_rpcs.sql -f supabase/migrations/0011_server_quote.sql -f supabase/tests/rls.sql -f supabase/tests/audit.sql -f supabase/tests/audit_fixes.sql -f supabase/tests/app_integration.sql -f supabase/tests/lifecycle.sql -f supabase/tests/cod.sql -f supabase/tests/second_audit.sql -f supabase/tests/third_audit.sql -f supabase/tests/fourth_audit.sql -f supabase/tests/sixth_audit_cod_lifecycle.sql -f supabase/tests/server_quote.sql
sh supabase/tests/concurrency.sh fr_fresh
echo "== upgrade with existing data =="
$P -d fr_upgrade -f supabase/tests/stub.sql -f supabase/migrations/0001_init.sql
$P -d fr_upgrade -c "insert into auth.users(email) values('old@demo.test'); insert into providers(name,location) values('DEMO Fuel Point',st_point(78,17)::geography); insert into requests(customer_id,service,location) select id,'petrol',st_point(78,17)::geography from profiles"
$P -d fr_upgrade -f supabase/migrations/0002_hardening.sql
$P -d fr_upgrade -f supabase/preflight.sql -f supabase/migrations/0003_audit.sql -f supabase/migrations/0004_audit_fixes.sql -f supabase/migrations/0005_app_integration.sql -f supabase/migrations/0006_full_lifecycle.sql -f supabase/migrations/0007_cod_and_hardening.sql -f supabase/migrations/0008_second_audit_fixes.sql -f supabase/migrations/0009_third_audit_full_persistence.sql -f supabase/migrations/0010_fourth_audit_security_and_rpcs.sql -f supabase/migrations/0011_server_quote.sql
$P -d fr_upgrade -c "do \$\$ begin if (select count(*) from requests where legacy_quantity) <> 1 or not (select convalidated from pg_constraint where conname='litres_matches_service') or not exists(select 1 from pg_trigger where tgrelid='public.requests'::regclass and tgname='guard' and pg_get_triggerdef(oid) like '%BEFORE UPDATE OF status, assignee_id, provider_id%') then raise 'upgrade check failed'; end if; end \$\$"
echo "upgrade OK"
