-- Run after 0001. Safe on a fresh project and on one that already ran 0001.
begin;

-- Who works for which provider (set by an admin)
create table provider_members (
  user_id uuid primary key references profiles on delete cascade,
  provider_id uuid not null references providers on delete cascade
);
-- Per-service quantity limit. Empty until an authorised source gives a real figure.
create table service_limits (
  service service_type primary key check (service in ('petrol','diesel')),
  max_litres numeric not null check (max_litres > 0),
  source text not null check (length(trim(source)) > 0)
);

alter table requests drop constraint requests_litres_check;
alter table requests add constraint litres_matches_service check (
  case when service in ('petrol','diesel') then litres is not null and litres > 0 and litres < 'Infinity'
       else litres is null end) not valid;
alter table requests add constraint state_has_owner check (
  (status not in ('accepted','en_route','arrived','completed') or provider_id is not null) and
  (status not in ('en_route','arrived','completed') or assignee_id is not null));
-- Phase 1 holds demo data only
alter table providers add constraint demo_only check (is_demo and name like 'DEMO %');
alter table requests add constraint demo_requests_only check (is_demo);

create index on requests (customer_id);
create index on requests (provider_id, status);
create index on requests (assignee_id);
create index on requests (vehicle_id);
create index on request_events (request_id);
create index on vehicles (owner_id);
create index on trusted_contacts (owner_id);
create index on sos_alerts (user_id);
create index on complaints (user_id);
create index on complaints (request_id);
create index on payments (request_id);
create index on provider_members (provider_id);

-- Helpers
create function my_role() returns user_role language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() $$;
create function my_provider() returns uuid language sql stable security definer set search_path = public as
$$ select provider_id from provider_members where user_id = auth.uid() $$;
create function manages(p uuid, s service_type) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(p = my_provider() and my_role() =
     (case when s in ('petrol','diesel') then 'bunk_worker' else 'mechanic' end)::user_role, false) $$;
create function audit(what text) returns void language sql security definer set search_path = public as
$$ insert into audit_logs(actor, action) values (auth.uid(), what) $$;

-- Validate every new request
create function check_request() returns trigger language plpgsql security definer set search_path = public as
$$ begin
  if new.provider_id is not null and not exists(
    select 1 from providers p join provider_services s on s.provider_id = p.id
    where p.id = new.provider_id and p.verified and p.available and s.service = new.service) then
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
create trigger before_request before insert on requests for each row execute function check_request();
grant insert (provider_id) on requests to authenticated;

-- Log only real status changes. Clients have no write grant on either log table.
drop trigger on_request on requests;
create trigger on_request_insert after insert on requests for each row execute function log_status();
create trigger on_request_status after update of status on requests
  for each row when (old.status is distinct from new.status) execute function log_status();

create function touch_location() returns trigger language plpgsql set search_path = public as
$$ begin new.updated_at = now(); return new; end $$;
create trigger touch before insert or update on partner_locations for each row execute function touch_location();
revoke insert, update on partner_locations from authenticated;
grant insert (partner_id, location), update (partner_id, location) on partner_locations to authenticated;

-- Server-side workflow (row locks stop two people claiming one request)
create function accept_request(rid uuid) returns void language plpgsql security definer set search_path = public as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or not manages(r.provider_id, r.service) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if r.status <> 'submitted' then raise exception 'request is %', r.status using errcode = 'check_violation'; end if;
  update requests set status = 'accepted' where id = rid;
end $$;

create function assign_request(rid uuid, worker uuid) returns void language plpgsql security definer set search_path = public as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or not (coalesce(is_admin(), false) or manages(r.provider_id, r.service)) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if r.status <> 'accepted' then raise exception 'request is %', r.status using errcode = 'check_violation'; end if;
  if not exists(select 1 from provider_members m join profiles p on p.id = m.user_id
     where m.user_id = worker and m.provider_id = r.provider_id and p.role =
       (case when r.service in ('petrol','diesel') then 'delivery' else 'mechanic' end)::user_role) then
    raise exception 'worker not eligible' using errcode = 'check_violation'; end if;
  update requests set assignee_id = worker where id = rid;
  perform audit('assign ' || rid || ' to ' || worker);
end $$;

-- Assigned worker only: accepted > en_route > arrived > completed
create function update_request_status(rid uuid, next request_status) returns void
language plpgsql security definer set search_path = public as
$$ declare r requests; begin
  select * into r from requests where id = rid for update;
  if not found or r.assignee_id is distinct from auth.uid()
     or r.provider_id is distinct from my_provider()
     or coalesce(my_role() not in ('delivery','mechanic'), true) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if not coalesce((r.status, next) in (('accepted','en_route'),('en_route','arrived'),('arrived','completed')), false) then
    raise exception 'cannot go from % to %', r.status, next using errcode = 'check_violation'; end if;
  update requests set status = next where id = rid;
end $$;

create function cancel_request(rid uuid) returns void language plpgsql security definer set search_path = public as
$$ begin
  update requests set status = 'cancelled'
  where id = rid and customer_id = auth.uid() and status in ('submitted','accepted');
  if not found then raise exception 'cannot cancel' using errcode = 'insufficient_privilege'; end if;
end $$;

create function admin_set_role(target uuid, new_role user_role, provider uuid default null) returns void
language plpgsql security definer set search_path = public as
$$ begin
  if not coalesce(is_admin(), false) or target = auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if new_role in ('bunk_worker','delivery','mechanic') and provider is null then
    raise exception 'provider required' using errcode = 'check_violation'; end if;
  update profiles set role = new_role where id = target;
  if not found then raise exception 'no such user'; end if;
  delete from provider_members where user_id = target;
  if new_role in ('bunk_worker','delivery','mechanic') then
    insert into provider_members values (target, provider); end if;
  perform audit('role ' || target || ' ' || new_role);
end $$;

create function admin_set_verified(provider uuid, ok boolean) returns void
language plpgsql security definer set search_path = public as
$$ begin
  if not coalesce(is_admin(), false) then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  update providers set verified = ok where id = provider;
  if not found then raise exception 'no such provider'; end if;
  perform audit('verify ' || provider || ' ' || ok);
end $$;

-- Visibility: customer, assigned worker (still a member), provider manager, admin
drop policy involved on requests;
create policy involved on requests for select to authenticated using (
  customer_id = auth.uid()
  or (assignee_id = auth.uid() and provider_id = my_provider())
  or manages(provider_id, service));
drop policy involved on payments;
create policy involved on payments for select to authenticated using (exists(
  select 1 from requests r where r.id = request_id and (r.customer_id = auth.uid() or manages(r.provider_id, r.service))));

do $$ declare t text; begin
  foreach t in array array['provider_members','service_limits'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    execute format('create policy admin_read on %I for select to authenticated using (is_admin())', t);
  end loop;
end $$;
create policy own_or_team on provider_members for select to authenticated
  using (user_id = auth.uid() or provider_id = my_provider());
create policy readable on service_limits for select to authenticated using (true);
create policy own_staff on providers for select to authenticated using (id = my_provider());

-- Supabase grants new functions and sequences to everyone by default: take that back
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on function is_admin(), new_user(), log_status(), nearby_providers(float,float,service_type,int),
  my_role(), my_provider(), manages(uuid,service_type), audit(text), check_request(), touch_location(),
  accept_request(uuid), assign_request(uuid,uuid), update_request_status(uuid,request_status), cancel_request(uuid),
  admin_set_role(uuid,user_role,uuid), admin_set_verified(uuid,boolean) from public, anon, authenticated;
grant execute on function is_admin(), my_role(), my_provider(), manages(uuid,service_type),
  nearby_providers(float,float,service_type,int), accept_request(uuid), assign_request(uuid,uuid),
  update_request_status(uuid,request_status), cancel_request(uuid),
  admin_set_role(uuid,user_role,uuid), admin_set_verified(uuid,boolean) to authenticated;

-- Profiles for users created before 0001
insert into profiles(id) select id from auth.users on conflict do nothing;
commit;
