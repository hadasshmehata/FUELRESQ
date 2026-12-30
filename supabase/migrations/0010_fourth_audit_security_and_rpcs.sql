-- Additive Fourth Audit security hardening & missing RPCs (0001-0009 remain untouched).
begin;

-- 1. Provider staff list for Supplier worker assignment (no hardcoded emails)
create or replace function provider_staff_list()
returns table(user_id uuid, full_name text, role text)
language sql stable security definer set search_path = public, extensions, pg_temp as
$$
  select p.id as user_id, p.full_name, p.role::text
  from provider_members pm
  join profiles p on p.id = pm.user_id
  where exists (
    select 1 from provider_members self_pm
    where self_pm.provider_id = pm.provider_id and self_pm.user_id = auth.uid()
  )
  order by p.full_name asc;
$$;

-- 2. Customer payment history
create or replace function customer_payment_history()
returns table(
  payment_id uuid,
  request_id uuid,
  service text,
  method text,
  status text,
  tx_ref text,
  amount_paise int,
  created_at timestamptz,
  confirmed_at timestamptz
)
language sql stable security definer set search_path = public, extensions, pg_temp as
$$
  select
    pm.id as payment_id,
    pm.request_id,
    r.service::text,
    pm.method,
    pm.status,
    pm.tx_ref,
    pm.amount_paise,
    pm.created_at,
    pm.confirmed_at
  from payments pm
  join requests r on r.id = pm.request_id
  where r.customer_id = auth.uid()
  order by pm.created_at desc
  limit 50;
$$;

-- 3. Active journey shares for authenticated owner
create or replace function list_my_journey_shares()
returns table(id uuid, token uuid, revoked boolean, expires_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public, extensions, pg_temp as
$$
  select js.id, js.token, js.revoked, js.expires_at, js.created_at
  from journey_shares js
  where js.owner_id = auth.uid()
  order by js.created_at desc
  limit 20;
$$;

-- 4. Admin partners & payments monitoring RPCs
create or replace function admin_list_partners()
returns table(user_id uuid, full_name text, role text, provider_id uuid, provider_name text, verified boolean)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not is_admin() then raise exception 'admin required' using errcode = 'insufficient_privilege'; end if;
  return query
  select p.id, p.full_name, p.role::text, pr.id, pr.name, pr.verified
  from provider_members pm
  join profiles p on p.id = pm.user_id
  join providers pr on pr.id = pm.provider_id
  order by pr.name asc, p.full_name asc
  limit 100;
end $$;

create or replace function admin_list_payments()
returns table(
  payment_id uuid,
  request_id uuid,
  method text,
  status text,
  tx_ref text,
  amount_paise int,
  created_at timestamptz,
  confirmed_at timestamptz
)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not is_admin() then raise exception 'admin required' using errcode = 'insufficient_privilege'; end if;
  return query
  select pm.id, pm.request_id, pm.method, pm.status, pm.tx_ref, pm.amount_paise, pm.created_at, pm.confirmed_at
  from payments pm
  order by pm.created_at desc
  limit 100;
end $$;

-- 5. Security audit: explicitly revoke PUBLIC/anon execution on privileged SECURITY DEFINER RPCs
do $$
declare
  fn text;
  privileged_fns text[] := array[
    'accept_request(uuid)',
    'assign_request(uuid, uuid)',
    'update_request_status(uuid, request_status)',
    'cancel_request(uuid)',
    'set_availability(boolean)',
    'route_request(uuid, uuid)',
    'admin_set_verified(uuid, boolean)',
    'admin_release(uuid)',
    'admin_set_role(uuid, user_role)',
    'create_simulated_payment(uuid, text, boolean)',
    'confirm_cod_payment(uuid)',
    'revoke_journey_share(uuid)',
    'get_request_partner_location(uuid)',
    'request_account_deletion()',
    'admin_resolve_complaint(uuid, boolean)',
    'set_default_vehicle(uuid)',
    'submit_request_review(uuid, int, text)',
    'provider_assigned_requests()',
    'customer_my_requests()',
    'get_request_payment(uuid)',
    'reject_request(uuid)',
    'update_provider_profile(uuid, text, int)',
    'admin_list_customers()',
    'admin_list_providers()',
    'admin_list_requests()',
    'admin_list_complaints()',
    'admin_list_audit_logs()',
    'provider_staff_list()',
    'customer_payment_history()',
    'list_my_journey_shares()',
    'admin_list_partners()',
    'admin_list_payments()'
  ];
begin
  foreach fn in array privileged_fns loop
    if to_regprocedure(fn) is not null then
      execute format('revoke all on function %s from public, anon', fn);
      execute format('grant execute on function %s to authenticated', fn);
    end if;
  end loop;
end $$;

commit;
