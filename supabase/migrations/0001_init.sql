create extension if not exists postgis with schema extensions;

create type user_role as enum ('customer','bunk_worker','delivery','mechanic','admin');
create type service_type as enum ('petrol','diesel','breakdown','tyre','battery','towing');
create type request_status as enum ('submitted','accepted','en_route','arrived','completed','cancelled');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text,
  role user_role not null default 'customer',
  language text not null default 'en'
);
create table vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  registration text not null,
  kind text not null check (kind in ('two_wheeler','car','commercial')),
  fuel service_type check (fuel in ('petrol','diesel'))
);
create table providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location geography(point,4326) not null,
  verified boolean not null default false,
  available boolean not null default false,
  is_demo boolean not null default true
);
create index on providers using gist (location);
create table provider_services (
  provider_id uuid references providers on delete cascade,
  service service_type,
  primary key (provider_id, service)
);
create table requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references profiles,
  provider_id uuid references providers,
  assignee_id uuid references profiles,
  vehicle_id uuid references vehicles on delete set null,
  service service_type not null,
  litres numeric check (litres > 0 and litres <= 10),
  location geography(point,4326) not null,
  scheduled_for timestamptz,
  status request_status not null default 'submitted',
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);
create table request_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references requests on delete cascade,
  status request_status not null,
  created_at timestamptz not null default now()
);
create table partner_locations (
  partner_id uuid primary key references profiles on delete cascade,
  location geography(point,4326) not null,
  updated_at timestamptz not null default now()
);
create table trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references profiles on delete cascade,
  name text not null,
  phone text not null
);
create table sos_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles,
  location geography(point,4326),
  created_at timestamptz not null default now()
);
create table reviews (
  request_id uuid primary key references requests on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text
);
create table complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles,
  request_id uuid references requests,
  body text not null,
  resolved boolean not null default false
);
create table payments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references requests,
  amount_paise int not null check (amount_paise >= 0),
  simulated boolean not null default true check (simulated)
);
create table audit_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  created_at timestamptz not null default now()
);

-- security definer helpers avoid recursive policies
create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create function new_user() returns trigger language plpgsql security definer set search_path = public as
$$ begin
  insert into profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

create function log_status() returns trigger language plpgsql security definer set search_path = public as
$$ begin
  insert into request_events(request_id, status) values (new.id, new.status);
  insert into audit_logs(actor, action) values (auth.uid(), 'request ' || new.id || ' ' || new.status);
  return new;
end $$;
create trigger on_request after insert or update of status on requests for each row execute function log_status();

create function nearby_providers(lat float, lng float, wanted service_type, radius_m int default 10000)
returns table(id uuid, name text, distance_m float, is_demo boolean)
language sql stable set search_path = public, extensions as
$$ select p.id, p.name, st_distance(p.location, st_point(lng,lat)::geography), p.is_demo
   from providers p join provider_services s on s.provider_id = p.id
   where p.verified and p.available and s.service = wanted
     and st_dwithin(p.location, st_point(lng,lat)::geography, radius_m)
   order by 3 $$;

do $$ declare t text; begin
  foreach t in array array['profiles','vehicles','providers','provider_services','requests','request_events',
    'partner_locations','trusted_contacts','sos_alerts','reviews','complaints','payments','audit_logs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    execute format('create policy admin_read on %I for select to authenticated using (is_admin())', t);
  end loop;
end $$;

-- users may edit their profile, never their role
grant update (full_name, phone, language) on profiles to authenticated;
create policy own_read on profiles for select to authenticated using (id = auth.uid());
create policy own_edit on profiles for update to authenticated using (id = auth.uid());

grant insert, update, delete on vehicles, trusted_contacts to authenticated;
create policy own on vehicles to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy own on trusted_contacts to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy listed on providers for select to authenticated using (verified);
create policy listed on provider_services for select to authenticated using (true);

-- status and assignment changes happen only on the server
grant insert (vehicle_id, service, litres, location, scheduled_for) on requests to authenticated;
create policy involved on requests for select to authenticated using (auth.uid() in (customer_id, assignee_id));
create policy create_own on requests for insert to authenticated with check (
  customer_id = auth.uid()
  and (vehicle_id is null or exists(select 1 from vehicles v where v.id = vehicle_id)));
create policy involved on request_events for select to authenticated using (exists(select 1 from requests r where r.id = request_id));
create policy involved on payments for select to authenticated using (exists(select 1 from requests r where r.id = request_id));

grant insert, update on partner_locations to authenticated;
create policy own on partner_locations to authenticated using (partner_id = auth.uid())
  with check (partner_id = auth.uid() and exists(select 1 from profiles where id = auth.uid() and role in ('delivery','mechanic')));

grant insert (location) on sos_alerts to authenticated;
create policy own_read on sos_alerts for select to authenticated using (user_id = auth.uid());
create policy own_add on sos_alerts for insert to authenticated with check (user_id = auth.uid());

grant insert (request_id, rating, comment) on reviews to authenticated;
create policy own_read on reviews for select to authenticated using (exists(select 1 from requests r where r.id = request_id));
create policy own_add on reviews for insert to authenticated with check (
  exists(select 1 from requests r where r.id = request_id and r.customer_id = auth.uid() and r.status = 'completed'));

grant insert (request_id, body) on complaints to authenticated;
create policy own_read on complaints for select to authenticated using (user_id = auth.uid());
create policy own_add on complaints for insert to authenticated with check (
  user_id = auth.uid() and (request_id is null or exists(select 1 from requests r where r.id = request_id)));
