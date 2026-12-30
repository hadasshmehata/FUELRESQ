\set ON_ERROR_STOP on
\o /dev/null
-- Dedicated tests for FR-01 through FR-07 (runs after rls.sql and audit.sql)
reset role;
update providers set verified=true, available=true, service_radius_m=10000;
update profiles set role='delivery' where id=u(5);
insert into provider_members values (u(5),'10000000-0000-0000-0000-000000000001') on conflict (user_id) do nothing;

-- =============================================================================
-- FR-01/02: Request access policies & non-PII provider history
-- =============================================================================
set role authenticated;
select login(1);
insert into requests(service,litres,location,provider_id)
  values ('diesel',5,st_point(78.4867,17.3850)::geography,'10000000-0000-0000-0000-000000000001');
reset role;
select id as fr_rid from requests where customer_id=u(1) and service='diesel' and status='submitted' \gset

set role authenticated;
select login(4);
select ok((select count(*) from requests where id=:'fr_rid')=1, 'FR-01 manager sees submitted verified request');
select accept_request(:'fr_rid');
select assign_request(:'fr_rid', u(5));
select login(5);
select ok((select count(*) from requests where id=:'fr_rid')=1, 'FR-01 assignee sees accepted verified request');
select update_request_status(:'fr_rid', 'en_route');
select update_request_status(:'fr_rid', 'arrived');
select update_request_status(:'fr_rid', 'completed');
select ok((select count(*) from requests where id=:'fr_rid')=0, 'FR-01 assignee loses direct row access after completion');
select login(4);
select ok((select count(*) from requests where id=:'fr_rid')=0, 'FR-01 manager loses direct row access after completion');

-- History RPC returns non-PII summary and never customer_id or location
select ok((select count(*) from provider_request_history() where id=:'fr_rid')=1, 'FR-02 manager reads provider_request_history');
select ok(not exists(
  select 1 from pg_proc p
  join pg_attribute a on a.attrelid = p.prorettype
  where p.proname = 'provider_request_history' and a.attname in ('customer_id','location','vehicle_id')
), 'FR-02 provider_request_history has no customer_id, location, or vehicle_id columns');
select login(1);
select ok((select count(*) from requests where id=:'fr_rid')=1, 'FR-01 customer retains access to own completed request');
select denied('select * from provider_request_history()', 'FR-02 customer cannot call provider_request_history');

-- Unverified provider hides active requests from manager/assignee
select login(1);
insert into requests(service,litres,location,provider_id)
  values ('diesel',4,st_point(78.4867,17.3850)::geography,'10000000-0000-0000-0000-000000000001');
select login(3);
select admin_set_verified('10000000-0000-0000-0000-000000000001', false);
select login(4);
select ok((select count(*) from requests where provider_id='10000000-0000-0000-0000-000000000001')=0, 'FR-01 manager cannot see requests while provider unverified');
select login(3);
select admin_set_verified('10000000-0000-0000-0000-000000000001', true);
select ok((select count(*) from requests where id=:'fr_rid')=1, 'FR-01 admin retains access');
select login(1);
-- Cancel the open diesel request so subsequent tests start clean
reset role;
select id as fr_open from requests where customer_id=u(1) and service='diesel' and status='submitted' \gset
set role authenticated; select login(1);
select cancel_request(:'fr_open');

-- =============================================================================
-- FR-03: Duplicate unscheduled request prevention (and SOS not blocked)
-- =============================================================================
select login(1);
insert into requests(service,litres,location)
  values ('diesel',3,st_point(78.4867,17.3850)::geography);
select denied(
  $q$insert into requests(service,litres,location) values ('diesel',2,st_point(78.4867,17.3850)::geography)$q$,
  'FR-03 duplicate open unscheduled request rejected', '23514');
insert into requests(service,litres,location,scheduled_for)
  values ('diesel',3,st_point(78.4867,17.3850)::geography, now() + interval '2 hours');
select ok((select count(*) from requests where customer_id=u(1) and service='diesel' and status='submitted')=2,
  'FR-03 scheduled request allowed alongside open unscheduled request');
insert into sos_alerts(location) values (st_point(78.4867,17.3850)::geography);
select ok((select count(*) from sos_alerts where user_id=u(1))>=1, 'FR-03 SOS alerts never blocked');
reset role;
delete from requests where customer_id=u(1) and service='diesel' and status='submitted';

-- =============================================================================
-- FR-04: Provider service radius
-- =============================================================================
select denied(
  $q$insert into providers(name,location,service_radius_m) values ('DEMO Bad Radius',st_point(78.48,17.38)::geography,0)$q$,
  'FR-04 non-positive provider service_radius_m rejected', '23514');
select ok((select service_radius_m from providers where id='10000000-0000-0000-0000-000000000001')=10000,
  'FR-04 demo default service_radius_m is 10000');

set role authenticated; select login(1);
select denied(
  $q$insert into requests(service,litres,location,provider_id) values ('diesel',2,st_point(78.0,17.0)::geography,'10000000-0000-0000-0000-000000000001')$q$,
  'FR-04 direct insert outside provider radius rejected', '23514');

insert into requests(service,litres,location)
  values ('diesel',2,st_point(78.0,17.0)::geography);
reset role;
select id as fr_far from requests where customer_id=u(1) and service='diesel' and status='submitted' \gset
set role authenticated; select login(1);
select denied(format('select route_request(%L, %L)', :'fr_far', '10000000-0000-0000-0000-000000000001'),
  'FR-04 route_request outside provider radius rejected', '23514');

-- Test accept_request when provider radius shrinks after routing
select login(1);
insert into requests(service,litres,location,provider_id)
  values ('petrol',2,st_point(78.495,17.390)::geography,'10000000-0000-0000-0000-000000000001');
reset role;
select id as fr_shrink from requests where customer_id=u(1) and service='petrol' and status='submitted' \gset
update providers set service_radius_m=100 where id='10000000-0000-0000-0000-000000000001';
set role authenticated; select login(4);
select denied(format('select accept_request(%L)', :'fr_shrink'),
  'FR-04 accept_request outside updated radius rejected', '23514');
reset role;
update providers set service_radius_m=10000 where id='10000000-0000-0000-0000-000000000001';
delete from requests where id in (:'fr_far', :'fr_shrink');

-- =============================================================================
-- FR-05: Text validation
-- =============================================================================
set role authenticated; select login(1);
select denied($q$insert into vehicles(registration,kind) values ('A','car')$q$, 'FR-05 short vehicle registration rejected', '23514');
select denied($q$insert into trusted_contacts(name,phone) values (' ','12345')$q$, 'FR-05 blank trusted contact name rejected', '23514');
select denied($q$insert into trusted_contacts(name,phone) values ('Mom','12')$q$, 'FR-05 short trusted contact phone rejected', '23514');
select denied($q$insert into complaints(body) values ('bad')$q$, 'FR-05 short complaint body rejected', '23514');
select denied(format('update profiles set full_name = repeat(''x'', 121) where id = %L', u(1)), 'FR-05 long profile name rejected', '23514');

-- =============================================================================
-- FR-06: Guard trigger scoped to status, assignee_id, provider_id
-- =============================================================================
reset role;
select ok((
  select pg_get_triggerdef(t.oid) like '%BEFORE UPDATE OF status, assignee_id, provider_id ON public.requests%'
  from pg_trigger t
  where t.tgrelid = 'public.requests'::regclass and t.tgname = 'guard' and not t.tgisinternal
), 'FR-06 guard trigger scoped to status, assignee_id, provider_id');

-- =============================================================================
-- FR-07: Reject past scheduled_for values on insertion
-- =============================================================================
set role authenticated; select login(1);
select denied(
  $q$insert into requests(service,litres,location,scheduled_for) values ('petrol',2,st_point(78.4867,17.3850)::geography, now() - interval '10 minutes')$q$,
  'FR-07 past scheduled_for rejected', '23514');
