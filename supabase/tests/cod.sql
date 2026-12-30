\set ON_ERROR_STOP on
\o /dev/null
-- Tests for 0007_cod_and_hardening.sql (COD payment lifecycle & journey share revocation)
reset role;
update providers set verified=true, available=true, service_radius_m=10000;
update profiles set role='delivery' where id=u(5);
insert into provider_members values (u(5),'10000000-0000-0000-0000-000000000001') on conflict (user_id) do nothing;
delete from requests where customer_id=u(1) and service='petrol' and status in ('submitted','accepted','en_route','arrived');

set role authenticated;
select login(1);
insert into requests(service,litres,location,provider_id)
  values ('petrol',5,st_point(78.4867,17.3850)::geography,'10000000-0000-0000-0000-000000000001');
reset role;
select id as cod_rid from requests where customer_id=u(1) and service='petrol' and status='submitted' \gset

-- 1. Customer creates COD payment (status = pending), duplicate blocked
set role authenticated; select login(1);
select ok((select status='pending' from create_simulated_payment(:'cod_rid', 'cash', false)),
  '0007 COD payment starts as pending');
select denied(format('select * from create_simulated_payment(%L, ''cash'', false)', :'cod_rid'),
  '0007 duplicate pending COD payment rejected', '23505');

-- 2. Provider cannot confirm COD before request is completed
select login(4);
select denied(format('select * from confirm_cod_payment(%L)', :'cod_rid'),
  '0007 cannot confirm COD before completion', '23514');

-- 3. Progress request to completed, then unauthorized user cannot confirm, authorized delivery confirms once
select accept_request(:'cod_rid');
select assign_request(:'cod_rid', u(5));
select login(5);
select update_request_status(:'cod_rid', 'en_route');
select update_request_status(:'cod_rid', 'arrived');
select update_request_status(:'cod_rid', 'completed');

select login(7);
select denied(format('select * from confirm_cod_payment(%L)', :'cod_rid'),
  '0007 other provider cannot confirm COD');

select login(5);
select ok((select status='paid' from confirm_cod_payment(:'cod_rid')),
  '0007 assigned partner confirms COD to paid');
select denied(format('select * from confirm_cod_payment(%L)', :'cod_rid'),
  '0007 duplicate COD confirmation rejected', '23514');

-- 4. Journey share revocation
select login(1);
insert into journey_shares(request_id) values (:'cod_rid');
reset role;
select id as js_id from journey_shares where owner_id=u(1) order by created_at desc limit 1 \gset
set role authenticated; select login(2);
select denied(format('select revoke_journey_share(%L)', :'js_id'),
  '0007 other customer cannot revoke journey share');
select login(1);
select revoke_journey_share(:'js_id');
select ok((select revoked from journey_shares where id=:'js_id'),
  '0007 owner revokes journey share');
