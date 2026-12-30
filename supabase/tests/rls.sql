\set ON_ERROR_STOP on
\pset tuples_only on
\o /dev/null
-- 1 customerA, 2 customerB, 3 admin, 4 bunk, 5 delivery, 6 mechanic, 7 other-provider bunk
insert into auth.users(id,email) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, e from unnest(array[
 'a@demo.test','b@demo.test','admin@demo.test','bunk@demo.test','delivery@demo.test','mechanic@demo.test','other@demo.test'])
 with ordinality t(e,n);
\i supabase/seed.sql
\i supabase/seed.sql
\o /dev/null

create function u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000'||n)::uuid $$;
create function login(n int) returns void language sql as $$ select set_config('test.uid', u(n)::text, false) $$;
create function ok(v boolean, label text) returns void language plpgsql as $$
begin if v is true then raise notice 'PASS %', label; else raise exception 'FAIL %', label; end if; end $$;
create function denied(q text, label text, want text default '42501') returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlstate = want then raise notice 'PASS %', label; return; end if;
    raise exception 'FAIL % (got % %)', label, sqlstate, sqlerrm; end;
  raise exception 'FAIL % (was allowed)', label;
end $$;

insert into providers(id,name,location,verified,available) values
 ('10000000-0000-0000-0000-000000000003','DEMO Other Bunk', st_point(78.5,17.4)::geography, true, true);
insert into provider_services values ('10000000-0000-0000-0000-000000000003','petrol');
update profiles set role='bunk_worker' where id=u(7);
insert into provider_members values (u(7),'10000000-0000-0000-0000-000000000003');
select ok((select count(*) from providers)=3, 'seed can run twice without duplicates');
select denied($q$insert into providers(name,location) values('Real Fuels',st_point(0,0)::geography)$q$,'provider without DEMO label rejected','23514');
select denied($q$update providers set is_demo=false$q$,'provider cannot be marked real','23514');

set role authenticated;
select login(1);
insert into requests(service,litres,location,provider_id) values ('petrol',25,st_point(78.48,17.38)::geography,'10000000-0000-0000-0000-000000000001');
insert into trusted_contacts(name,phone) values ('T','000');
select ok((select count(*) from requests)=1, 'customer creates and sees request (25 L, no arbitrary cap)');
select ok((select count(*) from nearby_providers(17.385,78.4867,'petrol'))=2, 'nearby search still works');
select denied($q$update profiles set role='admin'$q$,'no self role escalation');
select denied($q$select admin_set_role(u(1),'admin')$q$,'customer cannot call admin role function');
select denied($q$insert into provider_members values(u(1),'10000000-0000-0000-0000-000000000001')$q$,'cannot join a provider');
select denied($q$update requests set status='completed'$q$,'no direct status update');
select denied($q$insert into requests(service,litres,location,status) values('petrol',1,st_point(0,0)::geography,'completed')$q$,'cannot insert as completed');
select denied($q$insert into requests(customer_id,service,litres,location) values(u(2),'petrol',1,st_point(0,0)::geography)$q$,'cannot create for another user');
select denied($q$insert into request_events(request_id,status) select id,'completed' from requests$q$,'cannot forge request events');
select denied($q$insert into audit_logs(action) values('fake')$q$,'cannot forge audit log');
select denied($q$delete from audit_logs$q$,'cannot delete audit log');
select denied($q$select audit('fake')$q$,'cannot call audit helper');
select denied($q$insert into requests(service,location) values('petrol',st_point(0,0)::geography)$q$,'fuel needs a quantity','23514');
select denied($q$insert into requests(service,litres,location) values('tyre',2,st_point(0,0)::geography)$q$,'non-fuel takes no quantity','23514');
select denied($q$insert into requests(service,litres,location,provider_id) values('petrol',1,st_point(0,0)::geography,'10000000-0000-0000-0000-000000000002')$q$,'provider must offer the service','23514');

select login(2);
select ok((select count(*) from requests)=0 and (select count(*) from request_events)=0, 'other customer sees no request or events');
select ok((select count(*) from trusted_contacts)=0, 'contacts private');
select ok((select count(*) from audit_logs)=0, 'non-admin reads no audit rows');
select denied($q$select cancel_request(id) from (values('00000000-0000-0000-0000-0000000000ff'::uuid)) v(id)$q$,'cannot cancel unknown request');

reset role;
select id as rid from requests \gset
set role authenticated;
select login(2); select denied(format('select cancel_request(%L)',:'rid'),'cannot cancel another customer''s request');
select login(7); select ok((select count(*) from requests)=0,'other provider cannot see request');
select denied(format('select accept_request(%L)',:'rid'),'other provider cannot accept');
select login(6); select ok((select count(*) from requests)=0,'mechanic cannot see fuel request');
select login(5); select ok((select count(*) from requests)=0,'delivery sees nothing before assignment');
select denied(format('select accept_request(%L)',:'rid'),'delivery cannot accept');
select login(4); select ok((select count(*) from requests)=1,'own provider sees request');
select accept_request(:'rid');
select denied(format('select accept_request(%L)',:'rid'),'cannot accept twice','23514');
select denied(format('select assign_request(%L,u(6))',:'rid'),'cannot assign outside team','23514');
select assign_request(:'rid',u(5));
select login(4); select denied(format('select update_request_status(%L,''en_route'')',:'rid'),'only assignee updates');
select login(5); select ok((select count(*) from requests)=1,'assigned worker sees request');
select denied(format('select update_request_status(%L,''completed'')',:'rid'),'cannot skip steps','23514');
select update_request_status(:'rid','en_route');
select update_request_status(:'rid','arrived');
select update_request_status(:'rid','completed');
select login(1);
select denied(format('select cancel_request(%L)',:'rid'),'cannot cancel completed');
insert into reviews(request_id,rating) values (:'rid',5);
select ok((select count(*) from request_events)=5,'five status events logged');
select login(3);
select ok((select count(*) from audit_logs)=6,'admin reads 5 status entries and 1 assignment');
select denied($q$select admin_set_role(u(3),'customer')$q$,'admin cannot change own role');
select admin_set_role(u(2),'mechanic','10000000-0000-0000-0000-000000000002');
select admin_set_verified('10000000-0000-0000-0000-000000000003',false);
select ok((select count(*) from audit_logs)=8,'admin actions audited');
select admin_set_role(u(5),'customer');
select login(5); select ok((select count(*) from requests)=0,'removed worker loses access');

reset role; set role anon;
select denied($q$select * from requests$q$,'anonymous cannot read requests');
select denied($q$select nearby_providers(17,78,'petrol')$q$,'anonymous cannot call functions');
reset role;
insert into service_limits values ('petrol',5,'TEST ONLY');
set role authenticated; select login(1);
select denied($q$insert into requests(service,litres,location) values('petrol',6,st_point(0,0)::geography)$q$,'configured limit enforced','23514');
reset role;
select ok(not exists(select 1 from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity),'RLS on every public table');
