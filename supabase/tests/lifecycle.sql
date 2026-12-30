\set ON_ERROR_STOP on
\o /dev/null
-- Tests for 0006_full_lifecycle.sql
reset role;
update providers set verified=true, available=true, service_radius_m=10000;
update profiles set role='delivery' where id=u(5);
insert into provider_members values (u(5),'10000000-0000-0000-0000-000000000001') on conflict (user_id) do nothing;

set role authenticated;
select login(1);

-- 1. Idempotency key prevents duplicate insert
reset role;
delete from requests where customer_id=u(1) and service='diesel' and status in ('submitted','accepted','en_route','arrived');
set role authenticated; select login(1);
insert into requests(service,litres,location,provider_id,idempotency_key,scheduled_for)
  values ('diesel',5,st_point(78.4867,17.3850)::geography,'10000000-0000-0000-0000-000000000001','idem-sched-1', now() + interval '1 hour');
select denied(
  $q$insert into requests(service,litres,location,provider_id,idempotency_key,scheduled_for) values ('diesel',5,st_point(78.4867,17.3850)::geography,'10000000-0000-0000-0000-000000000001','idem-sched-1', now() + interval '2 hours')$q$,
  '0006 duplicate idempotency_key rejected', '23505');

insert into requests(service,litres,location,provider_id,idempotency_key)
  values ('diesel',5,st_point(78.4867,17.3850)::geography,'10000000-0000-0000-0000-000000000001','idem-1');

reset role;
select id as pay_rid from requests where customer_id=u(1) and idempotency_key='idem-1' \gset

-- 2. Simulated payment RPC: customer succeeds once, duplicate succeeded blocked, other customer blocked
set role authenticated; select login(2);
select denied(format('select * from create_simulated_payment(%L, ''upi'', false)', :'pay_rid'), '0006 other customer cannot pay');

select login(1);
select ok((select status='failed' from create_simulated_payment(:'pay_rid', 'card', true)), '0006 simulated payment failure recorded');
select ok((select status='succeeded' from create_simulated_payment(:'pay_rid', 'upi', false)), '0006 simulated payment retry succeeds');
select denied(format('select * from create_simulated_payment(%L, ''upi'', false)', :'pay_rid'), '0006 duplicate succeeded payment rejected', '23505');

-- 3. Scoped partner location RPC & journey_shares RLS
select ok((select count(*) from get_request_partner_location(:'pay_rid'))=0, '0006 partner location hidden before en_route');
insert into journey_shares(request_id) values (:'pay_rid');
select ok((select count(*) from journey_shares where owner_id=u(1))=1, '0006 owner creates journey share');
select login(2);
select ok((select count(*) from journey_shares)=0, '0006 other customer cannot read journey shares');

-- 4. Account deletion request & admin complaint resolution
select login(1);
select request_account_deletion();
select ok((select deletion_requested_at is not null from profiles where id=u(1)), '0006 customer requests account deletion');
insert into complaints(body) values ('Test complaint for admin resolution');
reset role;
select id as cmp_id from complaints where user_id=u(1) order by id desc limit 1 \gset
set role authenticated; select login(1);
select denied(format('select admin_resolve_complaint(%L, true)', :'cmp_id'), '0006 customer cannot resolve complaint');
select login(3);
select admin_resolve_complaint(:'cmp_id', true);
select ok((select resolved from complaints where id=:'cmp_id'), '0006 admin resolves complaint');

-- Cleanup open request (cancel instead of delete to preserve payments FK)
reset role;
update requests set status='cancelled' where id=:'pay_rid';
select ok((select relrowsecurity from pg_class where relnamespace='public'::regnamespace and relname='journey_shares'), '0006 RLS enabled on journey_shares');
