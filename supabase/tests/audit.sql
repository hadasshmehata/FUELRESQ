\set ON_ERROR_STOP on
\o /dev/null
-- runs after rls.sql, in the same database
delete from service_limits;
update profiles set role='delivery' where id=u(5);
insert into provider_members values (u(5),'10000000-0000-0000-0000-000000000001') on conflict (user_id) do nothing;
update providers set verified=true, available=true;
create function mk(out rid uuid) language sql as $$
  insert into requests(customer_id,service,litres,location) values (u(1),'petrol',1,st_point(78.48,17.38)::geography) returning id $$;
select mk() as r1 \gset
\set P '''10000000-0000-0000-0000-000000000001'''

set role authenticated; select login(1);
create temp table profiles(id uuid, role public.user_role);
insert into profiles values (u(1),'admin');
select ok(not is_admin() and my_role()='customer', 'temp table cannot fake admin');
drop table pg_temp.profiles;
select denied(format('select can_take(%L,''petrol'')', :P), 'internal helper not callable');
select login(2); select denied(format('select route_request(%L,%L)', :'r1', :P), 'other user cannot route');
select login(4); select denied(format('select accept_request(%L)', :'r1'), 'unrouted request cannot be accepted');
select ok((select count(*) from requests where id=:'r1')=0, 'unrouted request hidden from providers');
select login(1); select route_request(:'r1', :P);
select login(4); select set_availability(false);
select denied(format('select accept_request(%L)', :'r1'), 'unavailable provider cannot accept', '23514');
select set_availability(true);
select login(1); select denied('select set_availability(false)', 'customer cannot set availability');
select login(3); select admin_set_verified(:P, false);
select login(4); select denied(format('select accept_request(%L)', :'r1'), 'unverified provider cannot accept', '23514');
select login(3); select admin_set_verified(:P, true);
select login(4); select accept_request(:'r1');
select assign_request(:'r1', u(5));
select login(3); select admin_set_verified(:P, false);
select login(5); select denied(format('select update_request_status(%L,''en_route'')', :'r1'), 'suspended provider cannot travel', '23514');
select denied(format('select admin_release(%L)', :'r1'), 'only admin releases');
select login(3); select admin_release(:'r1'); select admin_set_verified(:P, true);
select login(5); select ok((select count(*) from requests where id=:'r1')=0, 'released worker loses access');
select login(1); select cancel_request(:'r1');
select ok((select status='cancelled' from requests where id=:'r1'), 'customer cancels');
select login(4); select denied(format('select accept_request(%L)', :'r1'), 'cancelled cannot be accepted');

-- SOS and location privacy
select login(1); insert into sos_alerts(location) values (st_point(78,17)::geography);
select ok((select count(*) from sos_alerts)=1, 'owner reads own SOS');
select denied('insert into sos_alerts(user_id) values (u(2))', 'cannot raise SOS as another user');
select denied('delete from sos_alerts', 'SOS cannot be deleted');
select login(5); insert into partner_locations(partner_id,location) values (u(5), st_point(78,17)::geography);
select ok((select count(*) from partner_locations)=1, 'partner reads own location');
select denied('insert into partner_locations(partner_id,location) values (u(6), st_point(1,1)::geography)', 'cannot write another location');
select login(1); select ok((select count(*) from partner_locations)=0, 'customer cannot read partner location');
select denied('insert into partner_locations(partner_id,location) values (u(1), st_point(1,1)::geography)', 'customer cannot publish location');
select login(4); select ok((select count(*) from partner_locations)=0 and (select count(*) from sos_alerts)=0 and (select count(*) from trusted_contacts)=0, 'manager sees no location, SOS or contacts');
select login(5); select ok((select count(*) from sos_alerts)=0, 'delivery sees no SOS');
select login(6); select ok((select count(*) from sos_alerts)+(select count(*) from partner_locations)=0, 'mechanic sees no SOS or location');
select login(3); select ok((select count(*) from trusted_contacts)=0, 'admin cannot read trusted contacts');
select ok((select count(*) from sos_alerts)=1 and (select count(*) from partner_locations)=1, 'admin reads SOS and locations');
select admin_set_role(u(5),'customer');
select ok((select count(*) from partner_locations)=0, 'demotion erases location');
reset role;
select ok(not exists(select 1 from pg_proc p where pronamespace='public'::regnamespace and prosecdef
  and not exists(select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')
  and not coalesce(array_to_string(proconfig,',') like '%pg_temp%', false)), 'all definer functions pin pg_temp last');
