-- Third audit tests for 0009_third_audit_full_persistence.sql
begin;

-- 1. Customer request & payment recovery + non-admin blocked from admin RPCs
do $$
declare
  rid uuid;
  cnt int;
  pay record;
begin
  set role authenticated;
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);

  insert into requests(service, litres, location, provider_id, payment_method, quote_amount_paise)
  values ('petrol', 5, st_point(78.48, 17.38)::geography, '10000000-0000-0000-0000-000000000001', 'cash', 57645)
  returning id into rid;

  perform create_simulated_payment(rid, 'cash', false);

  select count(*) into cnt from customer_my_requests() where id = rid and payment_status = 'pending';
  if cnt <> 1 then
    raise exception 'FAIL customer_my_requests did not return COD pending request';
  end if;
  raise notice 'PASS 0009 customer_my_requests restores request and COD pending status';

  select * into pay from get_request_payment(rid);
  if pay.status <> 'pending' or pay.amount_paise <> 57645 then
    raise exception 'FAIL get_request_payment mismatch';
  end if;
  raise notice 'PASS 0009 get_request_payment returns authoritative payment';

  -- Customer cannot call admin RPCs
  begin
    perform * from admin_list_customers();
    raise exception 'FAIL non-admin called admin_list_customers';
  exception when insufficient_privilege then
    raise notice 'PASS 0009 non-admin blocked from admin_list_customers';
  end;

  -- Provider reject test
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000004', false);
  perform reject_request(rid);
  raise notice 'PASS 0009 provider reject_request succeeded';

  -- Admin RPCs work for admin
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000003', false);
  select count(*) into cnt from admin_list_audit_logs();
  if cnt < 1 then
    raise exception 'FAIL admin_list_audit_logs returned empty';
  end if;
  raise notice 'PASS 0009 admin_list_audit_logs returned % entries', cnt;
end $$;

rollback;
