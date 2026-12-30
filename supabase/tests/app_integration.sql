\set ON_ERROR_STOP on
\o /dev/null
-- Tests for 0005_app_integration.sql (nearby_providers_geo, requests.notes, request_messages RLS)
reset role;
update providers set verified=true, available=true, service_radius_m=10000;
update profiles set role='customer' where id=u(2);
delete from provider_members where user_id=u(2);
update profiles set role='delivery' where id=u(5);
insert into provider_members values (u(5),'10000000-0000-0000-0000-000000000001') on conflict (user_id) do nothing;

-- 1. Anonymous cannot call nearby_providers_geo or read request_messages
set role anon;
select denied($q$select * from nearby_providers_geo(17.385,78.4867,'petrol')$q$, '0005 anon cannot call nearby_providers_geo');
select denied($q$select * from request_messages$q$, '0005 anon cannot read request_messages');

-- 2. Authenticated customer discovers demo provider with coordinates & creates request with notes
reset role;
set role authenticated;
select login(1);
select ok((select count(*) from nearby_providers_geo(17.385,78.4867,'petrol') where provider_lat is not null and provider_lng is not null)>=1,
  '0005 nearby_providers_geo returns coordinates');

reset role;
delete from requests where customer_id=u(1) and service='tyre' and status in ('submitted','accepted','en_route','arrived');
set role authenticated;
select login(1);
insert into requests(service,location,provider_id,notes)
  values ('tyre',st_point(78.49,17.39)::geography,'10000000-0000-0000-0000-000000000002','Front tyre flat');
reset role;
select id as msg_rid from requests where customer_id=u(1) and service='tyre' and status='submitted' \gset

-- 3. Chat RLS: involved customer & provider manager can read/send; other customer & other provider cannot
set role authenticated;
select login(1);
insert into request_messages(request_id,body) values (:'msg_rid','I am near Jubilee Hills');
select ok((select count(*) from request_messages where request_id=:'msg_rid')=1, '0005 customer reads own request chat');

select login(2);
select ok((select count(*) from request_messages where request_id=:'msg_rid')=0, '0005 other customer cannot read chat');
select denied(format('insert into request_messages(request_id,body) values (%L,''intruder'')', :'msg_rid'), '0005 other customer cannot send chat');

select login(7);
select ok((select count(*) from request_messages where request_id=:'msg_rid')=0, '0005 other provider cannot read chat');
select denied(format('insert into request_messages(request_id,body) values (%L,''intruder'')', :'msg_rid'), '0005 other provider cannot send chat');

-- 4. Completed/cancelled requests lock chat inserts
select login(1);
select cancel_request(:'msg_rid');
select denied(format('insert into request_messages(request_id,body) values (%L,''too late'')', :'msg_rid'), '0005 cannot send chat on cancelled request');

-- 5. RLS enabled on request_messages
reset role;
select ok((select relrowsecurity from pg_class where relnamespace='public'::regnamespace and relname='request_messages'), '0005 RLS enabled on request_messages');
