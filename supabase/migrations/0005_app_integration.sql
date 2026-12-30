-- Additive Phase 4 migration (runs after 0004_audit_fixes.sql; 0001-0004 remain untouched).
begin;

-- 1. Optional customer notes for roadside/fuel requests (FR-05 bounded)
alter table requests
  add column notes text constraint requests_notes_len check (notes is null or length(notes) <= 500);
grant insert (notes) on requests to authenticated;

-- 2. Provider discovery with coordinates for Leaflet/OSM markers
create function nearby_providers_geo(lat float, lng float, wanted service_type, radius_m int default 10000)
returns table(
  id uuid,
  name text,
  distance_m float,
  provider_lat float,
  provider_lng float,
  service_radius_m int,
  is_demo boolean
)
language sql stable set search_path = public, extensions as
$$ select
     p.id,
     p.name,
     st_distance(p.location, st_point(lng, lat)::geography),
     st_y(p.location::geometry),
     st_x(p.location::geometry),
     p.service_radius_m,
     p.is_demo
   from providers p
   join provider_services s on s.provider_id = p.id
   where p.verified
     and p.available
     and s.service = wanted
     and st_dwithin(p.location, st_point(lng, lat)::geography, least(radius_m, p.service_radius_m))
   order by 3 $$;

revoke execute on function nearby_providers_geo(float, float, service_type, int) from public, anon, authenticated;
grant execute on function nearby_providers_geo(float, float, service_type, int) to authenticated;

-- 3. Privacy-scoped in-app chat messages for active requests
create table request_messages (
  id bigint generated always as identity primary key,
  request_id uuid not null references requests on delete cascade,
  sender_id uuid not null default auth.uid() references profiles,
  body text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on request_messages (request_id, created_at);

alter table request_messages enable row level security;
revoke all on request_messages from anon, authenticated;
grant select, insert (request_id, body) on request_messages to authenticated;

create policy chat_involved_read on request_messages for select to authenticated using (
  exists (
    select 1 from requests r
    where r.id = request_id
      and (
        r.customer_id = auth.uid()
        or (r.assignee_id = auth.uid() and r.provider_id = my_provider())
        or manages(r.provider_id, r.service)
      )
  )
);

create policy chat_involved_insert on request_messages for insert to authenticated with check (
  sender_id = auth.uid()
  and exists (
    select 1 from requests r
    where r.id = request_id
      and r.status in ('submitted', 'accepted', 'en_route', 'arrived')
      and (
        r.customer_id = auth.uid()
        or (r.assignee_id = auth.uid() and r.provider_id = my_provider())
        or manages(r.provider_id, r.service)
      )
  )
);

commit;
