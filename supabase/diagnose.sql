-- Read-only. Paste into the Supabase SQL Editor to see which migrations your project has.
select migration, case when present then 'applied' else 'MISSING' end as state from (values
 ('0001', to_regclass('public.requests') is not null),
 ('0002', to_regclass('public.provider_members') is not null),
 ('0003', exists(select 1 from information_schema.columns where table_name='requests' and column_name='legacy_quantity')),
 ('0004', exists(select 1 from information_schema.columns where table_name='providers' and column_name='service_radius_m')),
 ('0005', exists(select 1 from pg_proc where proname='nearby_providers_geo')),
 ('0006', to_regclass('public.requests_customer_idempotency_uq') is not null),
 ('0007', exists(select 1 from pg_proc where proname='confirm_cod_payment')),
 ('0008', exists(select 1 from pg_proc where proname='check_request_vehicle_and_quote')),
 ('0009', to_regclass('public.safety_preferences') is not null),
 ('0010', exists(select 1 from pg_proc where proname='admin_list_payments')),
 ('0011', exists(select 1 from pg_proc where proname='set_server_quote'))
) m(migration, present) order by 1;
