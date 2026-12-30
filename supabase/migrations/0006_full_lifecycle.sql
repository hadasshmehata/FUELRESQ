-- Additive Phase 5/6 migration (runs after 0005_app_integration.sql; 0001-0005 remain untouched).
begin;

-- 1. Default vehicle support + edit grant
alter table vehicles add column is_default boolean not null default false;
create unique index vehicles_one_default_per_owner on vehicles (owner_id) where is_default;
grant update (registration, kind, fuel, is_default) on vehicles to authenticated;

-- 2. Request idempotency key to prevent duplicate submissions on retry/offline sync
alter table requests add column idempotency_key text;
create unique index requests_customer_idempotency_uq
  on requests (customer_id, idempotency_key)
  where idempotency_key is not null;
grant insert (idempotency_key) on requests to authenticated;

-- 3. Simulated payment lifecycle columns & server-side RPC
alter table payments
  add column method text not null default 'upi' check (method in ('upi','card','cash')),
  add column status text not null default 'succeeded' check (status in ('pending','processing','succeeded','failed','cancelled','refunded')),
  add column tx_ref text not null default ('SIM-' || replace(gen_random_uuid()::text, '-', '')),
  add column created_at timestamptz not null default now();
create unique index payments_one_succeeded_per_request
  on payments (request_id)
  where status = 'succeeded';

create function create_simulated_payment(rid uuid, pay_method text, fail_sim boolean default false)
returns table(payment_id uuid, tx_ref text, status text, amount_paise int)
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ declare
  r requests;
  calc_paise int;
  new_status text;
  pid uuid;
  tref text;
begin
  if pay_method not in ('upi','card','cash') then
    raise exception 'invalid payment method' using errcode = 'check_violation';
  end if;
  select * into r from requests where id = rid for update;
  if not found or r.customer_id <> auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if r.status = 'cancelled' then
    raise exception 'cannot pay for cancelled request' using errcode = 'check_violation';
  end if;

  -- Estimate in paise (strictly simulated)
  calc_paise := case
    when r.service = 'petrol' then coalesce(round(r.litres * 10500)::int, 52500)
    when r.service = 'diesel' then coalesce(round(r.litres * 9400)::int, 47000)
    else 39900
  end;
  new_status := case when fail_sim then 'failed' else 'succeeded' end;
  tref := 'SIM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into payments(request_id, amount_paise, simulated, method, status, tx_ref)
  values (rid, calc_paise, true, pay_method, new_status, tref)
  returning id into pid;

  perform audit('simulated_payment ' || rid || ' ' || new_status || ' ' || tref);
  return query select pid, tref, new_status, calc_paise;
end $$;

-- 4. Scoped partner location RPC (only customer of active en_route/arrived request)
create function get_request_partner_location(rid uuid)
returns table(lat float, lng float, updated_at timestamptz)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ declare r requests; begin
  select * into r from requests where id = rid;
  if not found or r.customer_id <> auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if r.status not in ('en_route','arrived') or r.assignee_id is null then
    return;
  end if;
  return query
  select st_y(pl.location::geometry), st_x(pl.location::geometry), pl.updated_at
  from partner_locations pl
  where pl.partner_id = r.assignee_id;
end $$;

-- 5. Consent-based revocable Journey Sharing with expiry
create table journey_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  request_id uuid references requests on delete cascade,
  revoked boolean not null default false,
  expires_at timestamptz not null default (now() + interval '4 hours'),
  created_at timestamptz not null default now()
);
alter table journey_shares enable row level security;
revoke all on journey_shares from anon, authenticated;
grant select, insert (request_id, expires_at), update (revoked) on journey_shares to authenticated;
create policy own_shares on journey_shares for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- 6. Admin complaint resolution + Customer account deletion request
alter table profiles add column deletion_requested_at timestamptz;

create function request_account_deletion() returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ begin
  update profiles set deletion_requested_at = now() where id = auth.uid();
  perform audit('account_deletion_requested ' || auth.uid());
end $$;

create function admin_resolve_complaint(cid uuid, ok boolean) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not coalesce(is_admin(), false) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update complaints set resolved = ok where id = cid;
  if not found then raise exception 'no such complaint'; end if;
  perform audit('complaint ' || cid || ' resolved=' || ok);
end $$;

revoke execute on function create_simulated_payment(uuid, text, boolean),
  get_request_partner_location(uuid), request_account_deletion(), admin_resolve_complaint(uuid, boolean)
  from public, anon, authenticated;
grant execute on function create_simulated_payment(uuid, text, boolean),
  get_request_partner_location(uuid), request_account_deletion(), admin_resolve_complaint(uuid, boolean)
  to authenticated;

commit;
