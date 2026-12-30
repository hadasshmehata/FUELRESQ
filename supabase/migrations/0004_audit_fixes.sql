-- Run after 0003_audit.sql. Implements FR-01 through FR-07 without modifying 0001-0003.
begin;

-- =============================================================================
-- FR-01/02: Request access policies & non-PII provider history
-- =============================================================================
drop policy involved on requests;
create policy involved on requests for select to authenticated using (
  customer_id = auth.uid()
  or (
    status in ('submitted', 'accepted', 'en_route', 'arrived')
    and exists (select 1 from providers p where p.id = provider_id and p.verified)
    and (
      (assignee_id = auth.uid() and provider_id = my_provider())
      or manages(provider_id, service)
    )
  )
);

-- Provider history RPC: never returns customer_id, vehicle_id, or location
create function provider_request_history(limit_count int default 50)
returns table(
  id uuid,
  service service_type,
  litres numeric,
  status request_status,
  scheduled_for timestamptz,
  created_at timestamptz,
  legacy_quantity boolean
)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as
$$ begin
  if coalesce(my_role() not in ('bunk_worker', 'delivery', 'mechanic'), true)
     or my_provider() is null then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  return query
  select r.id, r.service, r.litres, r.status, r.scheduled_for, r.created_at, r.legacy_quantity
  from requests r
  where r.provider_id = my_provider()
    and (
      manages(r.provider_id, r.service)
      or r.assignee_id = auth.uid()
    )
  order by r.created_at desc
  limit greatest(1, least(coalesce(limit_count, 50), 200));
end $$;

-- =============================================================================
-- FR-04: Provider service radius (demo default: 10000 m = 10 km)
-- =============================================================================
alter table providers
  add column service_radius_m int not null default 10000
  constraint positive_service_radius check (service_radius_m > 0);

comment on column providers.service_radius_m is
  'Maximum service radius in metres; demo default is 10000 m (10 km).';

create or replace function nearby_providers(lat float, lng float, wanted service_type, radius_m int default 10000)
returns table(id uuid, name text, distance_m float, is_demo boolean)
language sql stable set search_path = public, extensions as
$$ select p.id, p.name, st_distance(p.location, st_point(lng,lat)::geography), p.is_demo
   from providers p join provider_services s on s.provider_id = p.id
   where p.verified and p.available and s.service = wanted
     and st_dwithin(p.location, st_point(lng,lat)::geography, least(radius_m, p.service_radius_m))
   order by 3 $$;

drop function if exists can_take(uuid, service_type);
create function can_take(p uuid, s service_type, req_location geography default null) returns boolean
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ begin
  -- the row lock makes a concurrent suspension wait until this transaction ends
  perform 1 from providers
  where id = p and verified and available
    and (req_location is null or st_dwithin(location, req_location, service_radius_m))
  for share;
  return found and exists(select 1 from provider_services where provider_id = p and service = s);
end $$;

-- =============================================================================
-- FR-03, FR-04, FR-07: check_request() (duplicate prevention, radius, schedule)
-- =============================================================================
create or replace function check_request() returns trigger language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ begin
  -- FR-07: reject past scheduled_for values on insertion
  if new.scheduled_for is not null and new.scheduled_for < now() then
    raise exception 'scheduled_for cannot be in the past' using errcode = 'check_violation';
  end if;

  -- FR-03: one open unscheduled request per customer and service (advisory lock prevents races)
  if new.scheduled_for is null then
    perform pg_advisory_xact_lock(hashtext(new.customer_id::text), hashtext(new.service::text));
    if exists (
      select 1 from requests
      where customer_id = new.customer_id
        and service = new.service
        and scheduled_for is null
        and status in ('submitted', 'accepted', 'en_route', 'arrived')
    ) then
      raise exception 'open unscheduled request already exists for this service' using errcode = 'check_violation';
    end if;
  end if;

  -- FR-04: enforce provider service, availability, verification, and service_radius_m
  if new.provider_id is not null and not exists(
    select 1 from providers p join provider_services s on s.provider_id = p.id
    where p.id = new.provider_id and p.verified and p.available and s.service = new.service
      and st_dwithin(p.location, new.location, p.service_radius_m)) then
    raise exception 'provider cannot take this service' using errcode = 'check_violation';
  end if;

  if new.vehicle_id is not null and not exists(
    select 1 from vehicles where id = new.vehicle_id and owner_id = new.customer_id) then
    raise exception 'not your vehicle' using errcode = 'insufficient_privilege';
  end if;

  if exists(select 1 from service_limits where service = new.service and new.litres > max_litres) then
    raise exception 'quantity above service limit' using errcode = 'check_violation';
  end if;

  return new;
end $$;

create or replace function accept_request(rid uuid) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or not manages(r.provider_id, r.service) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if r.status <> 'submitted' then raise exception 'request is %', r.status using errcode = 'check_violation'; end if;
  if r.legacy_quantity then raise exception 'quantity unknown, create a new request' using errcode = 'check_violation'; end if;
  if not can_take(r.provider_id, r.service, r.location) then
    raise exception 'provider not verified, unavailable, or outside service radius' using errcode = 'check_violation'; end if;
  update requests set status = 'accepted' where id = rid;
end $$;

create or replace function route_request(rid uuid, provider uuid) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or not coalesce(r.customer_id = auth.uid() or is_admin(), false) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if r.status <> 'submitted' or r.legacy_quantity then
    raise exception 'cannot route this request' using errcode = 'check_violation'; end if;
  if not can_take(provider, r.service, r.location) then
    raise exception 'provider cannot take this request' using errcode = 'check_violation'; end if;
  update requests set provider_id = provider where id = rid;
  perform audit('route ' || rid || ' to ' || provider);
end $$;

-- =============================================================================
-- FR-05: Text validation (report violations before applying constraints)
-- =============================================================================
do $$ declare v_count int; begin
  select
    (select count(*) from profiles where length(full_name) > 120
       or (phone is not null and length(trim(phone)) not between 3 and 20)
       or length(trim(language)) not between 2 and 16)
    + (select count(*) from vehicles where length(trim(registration)) not between 2 and 32)
    + (select count(*) from providers where length(trim(name)) not between 2 and 120)
    + (select count(*) from trusted_contacts where length(trim(name)) not between 1 and 100
       or length(trim(phone)) not between 3 and 20)
    + (select count(*) from reviews where comment is not null and length(comment) > 1000)
    + (select count(*) from complaints where length(trim(body)) not between 5 and 2000)
  into v_count;

  if v_count > 0 then
    raise exception 'FR-05 pre-check failed: % existing text length violation(s) found', v_count
      using errcode = 'check_violation';
  end if;
end $$;

alter table profiles
  add constraint profiles_full_name_len check (length(full_name) <= 120),
  add constraint profiles_phone_len check (phone is null or length(trim(phone)) between 3 and 20),
  add constraint profiles_language_len check (length(trim(language)) between 2 and 16);

alter table vehicles
  add constraint vehicles_registration_len check (length(trim(registration)) between 2 and 32);

alter table providers
  add constraint providers_name_len check (length(trim(name)) between 2 and 120);

alter table trusted_contacts
  add constraint trusted_contacts_name_len check (length(trim(name)) between 1 and 100),
  add constraint trusted_contacts_phone_len check (length(trim(phone)) between 3 and 20);

alter table reviews
  add constraint reviews_comment_len check (comment is null or length(comment) <= 1000);

alter table complaints
  add constraint complaints_body_len check (length(trim(body)) between 5 and 2000);

-- =============================================================================
-- FR-06: Recreate guard trigger scoped to status, assignee_id, provider_id
-- =============================================================================
drop trigger guard on requests;
create trigger guard before update of status, assignee_id, provider_id on requests
  for each row execute function guard_progress();

-- =============================================================================
-- Function privileges
-- =============================================================================
revoke execute on function provider_request_history(int), can_take(uuid,service_type,geography)
  from public, anon, authenticated;
grant execute on function provider_request_history(int) to authenticated;

commit;
