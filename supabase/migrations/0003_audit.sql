-- Run after 0002.
begin;

-- Legacy rows: mark unknown quantities instead of inventing them, then validate
alter table requests add column legacy_quantity boolean not null default false;
alter table requests drop constraint litres_matches_service;
update requests set legacy_quantity = true where not coalesce(
  case when service in ('petrol','diesel') then litres > 0 and litres < 'Infinity' else litres is null end, false);
alter table requests add constraint litres_matches_service check (legacy_quantity or coalesce(
  case when service in ('petrol','diesel') then litres > 0 and litres < 'Infinity' else litres is null end, false)) not valid;
alter table requests validate constraint litres_matches_service;

create function can_take(p uuid, s service_type) returns boolean
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ begin
  -- the row lock makes a concurrent suspension wait until this transaction ends
  perform 1 from providers where id = p and verified and available for share;
  return found and exists(select 1 from provider_services where provider_id = p and service = s);
end $$;

create or replace function accept_request(rid uuid) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or not manages(r.provider_id, r.service) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if r.status <> 'submitted' then raise exception 'request is %', r.status using errcode = 'check_violation'; end if;
  if r.legacy_quantity then raise exception 'quantity unknown, create a new request' using errcode = 'check_violation'; end if;
  if not can_take(r.provider_id, r.service) then
    raise exception 'provider not verified or not available' using errcode = 'check_violation'; end if;
  update requests set status = 'accepted' where id = rid;
end $$;

-- Customer (own request) or admin picks or changes the provider while still submitted
create function route_request(rid uuid, provider uuid) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or not coalesce(r.customer_id = auth.uid() or is_admin(), false) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if r.status <> 'submitted' or r.legacy_quantity then
    raise exception 'cannot route this request' using errcode = 'check_violation'; end if;
  if not can_take(provider, r.service) then
    raise exception 'provider cannot take this request' using errcode = 'check_violation'; end if;
  update requests set provider_id = provider where id = rid;
  perform audit('route ' || rid || ' to ' || provider);
end $$;

-- Admin returns a stuck request to the queue
create function admin_release(rid uuid) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ begin
  if not coalesce(is_admin(), false) then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  update requests set status = 'submitted', provider_id = null, assignee_id = null
    where id = rid and status in ('submitted','accepted','en_route','arrived') and not legacy_quantity;
  if not found then raise exception 'cannot release' using errcode = 'check_violation'; end if;
  perform audit('release ' || rid);
end $$;

create function set_availability(open boolean) returns void language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ begin
  if not coalesce(my_role() in ('bunk_worker','mechanic'), false) or my_provider() is null then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  update providers set available = open where id = my_provider();
  perform audit('availability ' || my_provider() || ' ' || open);
end $$;

-- Suspended providers cannot be assigned work or start travel
create function guard_progress() returns trigger language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ begin
  if (new.status in ('en_route','arrived') or new.assignee_id is distinct from old.assignee_id)
     and new.assignee_id is not null
     and not exists(select 1 from providers where id = new.provider_id and verified) then
    raise exception 'provider is not verified' using errcode = 'check_violation'; end if;
  return new;
end $$;
create trigger guard before update on requests for each row execute function guard_progress();

-- A role change removes that person's stored location
create function forget_location() returns trigger language plpgsql security definer
set search_path = public, extensions, pg_temp as
$$ begin delete from partner_locations where partner_id = new.id; return new; end $$;
create trigger on_role_change after update of role on profiles
  for each row when (old.role is distinct from new.role) execute function forget_location();

-- Least privilege: admins do not need to browse personal emergency contacts
drop policy admin_read on trusted_contacts;

-- Temp tables must never shadow real ones inside privileged functions
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
    and not exists(select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f);
  end loop;
end $$;

revoke execute on function can_take(uuid,service_type), route_request(uuid,uuid), admin_release(uuid),
  set_availability(boolean), guard_progress(), forget_location() from public, anon, authenticated;
grant execute on function route_request(uuid,uuid), admin_release(uuid), set_availability(boolean) to authenticated;
commit;
