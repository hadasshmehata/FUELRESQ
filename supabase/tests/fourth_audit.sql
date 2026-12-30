-- Fourth audit tests for 0010_fourth_audit_security_and_rpcs.sql
begin;

-- 1. Anon cannot execute privileged SECURITY DEFINER RPCs
do $$
begin
  set role anon;
  begin
    perform * from customer_my_requests();
    raise exception 'FAIL anon called customer_my_requests';
  exception when insufficient_privilege then
    raise notice 'PASS 0010 anon blocked from customer_my_requests';
  end;
  begin
    perform * from admin_list_payments();
    raise exception 'FAIL anon called admin_list_payments';
  exception when insufficient_privilege then
    raise notice 'PASS 0010 anon blocked from admin_list_payments';
  end;
end $$;

-- 2. Authenticated customer payment history & journey share listing
do $$
declare
  rid uuid;
  cnt int;
begin
  set role authenticated;
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);

  insert into requests(service, litres, location, provider_id, payment_method, quote_amount_paise)
  values ('petrol', 5, st_point(78.48, 17.38)::geography, '10000000-0000-0000-0000-000000000001', 'upi', 57645)
  returning id into rid;
  perform create_simulated_payment(rid, 'upi', false);

  select count(*) into cnt from customer_payment_history() where request_id = rid and status = 'succeeded';
  if cnt <> 1 then
    raise exception 'FAIL customer_payment_history missing payment';
  end if;
  raise notice 'PASS 0010 customer_payment_history returned payment';

  insert into journey_shares(request_id) values (rid);
  select count(*) into cnt from list_my_journey_shares() where not revoked;
  if cnt < 1 then
    raise exception 'FAIL list_my_journey_shares empty';
  end if;
  raise notice 'PASS 0010 list_my_journey_shares returned active share';

  -- Cross-provider check: customer cannot call provider_staff_list and get staff
  select count(*) into cnt from provider_staff_list();
  if cnt <> 0 then
    raise exception 'FAIL customer saw provider staff';
  end if;
  raise notice 'PASS 0010 customer sees 0 provider staff';

  -- Admin check
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000003', false);
  select count(*) into cnt from admin_list_payments();
  if cnt < 1 then
    raise exception 'FAIL admin_list_payments empty';
  end if;
  raise notice 'PASS 0010 admin_list_payments returned % rows', cnt;
end $$;

rollback;
