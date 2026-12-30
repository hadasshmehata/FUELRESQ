-- Additive Third Audit full-persistence & authorization migration (0001-0008 remain untouched).
begin;

-- 1. Customer request & payment recovery RPCs
create or replace function customer_my_requests()
returns table(
  id uuid,
  service text,
  litres numeric,
  status text,
  payment_method text,
  quote_amount_paise int,
  quote_expires_at timestamptz,
  vehicle_id uuid,
  vehicle_registration text,
  provider_name text,
  payment_status text,
  tx_ref text,
  payment_amount_paise int,
  payment_created_at timestamptz,
  payment_confirmed_at timestamptz,
  lat float,
  lng float,
  created_at timestamptz
)
language sql stable security definer set search_path = public, extensions, pg_temp as
$$
  select
    r.id,
    r.service::text,
    r.litres,
    r.status::text,
    r.payment_method,
    r.quote_amount_paise,
    r.quote_expires_at,
    r.vehicle_id,
    v.registration as vehicle_registration,
    pr.name as provider_name,
    p.status as payment_status,
    p.tx_ref,
    p.amount_paise as payment_amount_paise,
    p.created_at as payment_created_at,
    p.confirmed_at as payment_confirmed_at,
    st_y(r.location::geometry) as lat,
    st_x(r.location::geometry) as lng,
    r.created_at
  from requests r
  left join vehicles v on v.id = r.vehicle_id
  left join providers pr on pr.id = r.provider_id
  left join lateral (
    select pm.status, pm.tx_ref, pm.amount_paise, pm.created_at, pm.confirmed_at
    from payments pm
    where pm.request_id = r.id
    order by pm.created_at desc
    limit 1
  ) p on true
  where r.customer_id = auth.uid()
  order by r.created_at desc
  limit 50;
$$;

create or replace function get_request_payment(rid uuid)
returns table(
  payment_id uuid,
  method text,
  status text,
  tx_ref text,
  amount_paise int,
  created_at timestamptz,
  confirmed_at timestamptz
)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ declare r requests; begin
  select * into r from requests where id = rid;
  if not found or not (
    r.customer_id = auth.uid()
    or r.assignee_id = auth.uid()
    or exists (select 1 from provider_members pm where pm.provider_id = r.provider_id and pm.user_id = auth.uid())
    or is_admin()
  ) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  return query
  select pm.id, pm.method, pm.status, pm.tx_ref, pm.amount_paise, pm.created_at, pm.confirmed_at
  from payments pm
  where pm.request_id = rid
  order by pm.created_at desc
  limit 1;
end $$;

-- 2. SAFE: Safety preferences + SOS location availability metadata
alter table sos_alerts
  add column if not exists location_available boolean not null default true,
  add column if not exists location_note text;

grant insert (location_available, location_note) on sos_alerts to authenticated;

create table if not exists safety_preferences (
  owner_id uuid primary key default auth.uid() references profiles on delete cascade,
  live_share boolean not null default false,
  auto_notify boolean not null default true,
  solo_women_mode boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table safety_preferences enable row level security;
create policy safety_prefs_owner_all on safety_preferences for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
grant select, insert, update on safety_preferences to authenticated;

-- Ensure trusted_contacts update/delete work for owner
grant select, insert, update, delete on trusted_contacts to authenticated;

-- 3. Provider reject & profile update RPCs
alter table requests
  add column if not exists rejected_by uuid references profiles,
  add column if not exists rejected_at timestamptz;

create or replace function reject_request(rid uuid)
returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or not (
    manages(r.provider_id, r.service)
    or r.assignee_id = auth.uid()
    or is_admin()
  ) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if r.status not in ('submitted','accepted') then
    raise exception 'cannot reject request in status %', r.status using errcode = 'check_violation';
  end if;
  update requests
  set status = 'cancelled', rejected_by = auth.uid(), rejected_at = now()
  where id = rid;
  perform audit('provider_reject ' || rid);
end $$;

create or replace function update_provider_profile(pid uuid, new_name text, new_radius_m int)
returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ declare pr providers; begin
  select * into pr from providers where id = pid for update;
  if not found or not (
    exists (select 1 from provider_members pm where pm.provider_id = pid and pm.user_id = auth.uid())
    or is_admin()
  ) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if new_radius_m is null or new_radius_m <= 0 then
    raise exception 'service_radius_m must be positive' using errcode = 'check_violation';
  end if;
  if char_length(trim(coalesce(new_name, ''))) < 2 or char_length(trim(new_name)) > 120 then
    raise exception 'invalid provider name length' using errcode = 'check_violation';
  end if;
  if pr.is_demo and new_name not ilike '%DEMO%' then
    raise exception 'demo provider name must retain DEMO label' using errcode = 'check_violation';
  end if;
  update providers set name = trim(new_name), service_radius_m = new_radius_m where id = pid;
  perform audit('update_provider_profile ' || pid || ' radius=' || new_radius_m);
end $$;

-- 4. Admin database-backed management RPCs (all strictly gated by is_admin())
create or replace function admin_list_customers()
returns table(id uuid, full_name text, role text, phone text, language text)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not is_admin() then raise exception 'admin required' using errcode = 'insufficient_privilege'; end if;
  return query
  select p.id, p.full_name, p.role::text, p.phone, p.language
  from profiles p
  order by p.full_name asc
  limit 100;
end $$;

create or replace function admin_list_providers()
returns table(id uuid, name text, verified boolean, available boolean, service_radius_m int, is_demo boolean)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not is_admin() then raise exception 'admin required' using errcode = 'insufficient_privilege'; end if;
  return query
  select pr.id, pr.name, pr.verified, pr.available, pr.service_radius_m, pr.is_demo
  from providers pr
  order by pr.name asc
  limit 100;
end $$;

create or replace function admin_list_requests()
returns table(
  id uuid,
  service text,
  litres numeric,
  status text,
  provider_name text,
  payment_method text,
  payment_status text,
  tx_ref text,
  quote_amount_paise int,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not is_admin() then raise exception 'admin required' using errcode = 'insufficient_privilege'; end if;
  return query
  select
    r.id, r.service::text, r.litres, r.status::text,
    pr.name as provider_name, r.payment_method,
    pm.status as payment_status, pm.tx_ref, r.quote_amount_paise, r.created_at
  from requests r
  left join providers pr on pr.id = r.provider_id
  left join lateral (
    select p.status, p.tx_ref from payments p where p.request_id = r.id order by p.created_at desc limit 1
  ) pm on true
  order by r.created_at desc
  limit 100;
end $$;

create or replace function admin_list_complaints()
returns table(id uuid, body text, resolved boolean)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not is_admin() then raise exception 'admin required' using errcode = 'insufficient_privilege'; end if;
  return query
  select c.id, c.body, c.resolved
  from complaints c
  order by c.resolved asc
  limit 100;
end $$;

create or replace function admin_list_audit_logs()
returns table(id bigint, actor uuid, action text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not is_admin() then raise exception 'admin required' using errcode = 'insufficient_privilege'; end if;
  return query
  select a.id, a.actor, a.action, a.created_at
  from audit_logs a
  order by a.id desc
  limit 100;
end $$;

commit;
