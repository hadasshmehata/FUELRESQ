-- Sixth audit end-to-end COD lifecycle regression test
begin;

do $$
declare
  rid uuid;
  pay_rec record;
  cnt int;
begin
  -- 1. Customer creates request with COD & simulated payment -> status = pending
  set role authenticated;
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);

  insert into requests(service, litres, location, provider_id, payment_method, quote_amount_paise)
  values ('petrol', 5, st_point(78.48, 17.38)::geography, '10000000-0000-0000-0000-000000000001', 'cash', 57645)
  returning id into rid;

  select * into pay_rec from create_simulated_payment(rid, 'cash', false);
  if pay_rec.status <> 'pending' then
    raise exception 'FAIL COD should start pending, got %', pay_rec.status;
  end if;
  raise notice 'PASS 6th-audit step 1-2: COD starts pending (%)', pay_rec.tx_ref;

  -- 2. Provider manager accepts & assigns partner (uid 4 = bunk_worker, uid 5 = delivery)
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000004', false);
  perform accept_request(rid);
  perform assign_request(rid, '00000000-0000-0000-0000-000000000005');
  raise notice 'PASS 6th-audit step 3: provider accepted and assigned partner';

  -- 3. Partner progresses en_route -> arrived -> completed
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000005', false);
  perform update_request_status(rid, 'en_route');
  perform update_request_status(rid, 'arrived');
  perform update_request_status(rid, 'completed');
  raise notice 'PASS 6th-audit step 4-5: partner progressed to completed';

  -- 4. Unauthorized customer cannot confirm COD
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);
  begin
    perform confirm_cod_payment(rid);
    raise exception 'FAIL customer confirmed own COD';
  exception when insufficient_privilege then
    raise notice 'PASS 6th-audit step 10: unauthorized customer blocked from COD confirm';
  end;

  -- 5. Assigned partner confirms COD -> paid
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000005', false);
  perform confirm_cod_payment(rid);
  raise notice 'PASS 6th-audit step 6-7: authorized partner confirmed COD -> paid';

  -- 6. Duplicate confirmation rejected
  begin
    perform confirm_cod_payment(rid);
    raise exception 'FAIL duplicate COD confirmation allowed';
  exception when check_violation then
    raise notice 'PASS 6th-audit step 9: duplicate COD confirmation rejected';
  end;

  -- 7. Customer, Provider/Partner, and Admin all see consistent paid status
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);
  select count(*) into cnt from customer_payment_history() where request_id = rid and status = 'paid';
  if cnt <> 1 then raise exception 'FAIL customer_payment_history missing paid'; end if;

  perform set_config('test.uid', '00000000-0000-0000-0000-000000000004', false);
  select count(*) into cnt from provider_assigned_requests() where id = rid and payment_status = 'paid';
  if cnt <> 1 then raise exception 'FAIL provider_assigned_requests missing paid'; end if;

  perform set_config('test.uid', '00000000-0000-0000-0000-000000000003', false);
  select count(*) into cnt from admin_list_payments() where request_id = rid and status = 'paid';
  if cnt <> 1 then raise exception 'FAIL admin_list_payments missing paid'; end if;

  raise notice 'PASS 6th-audit step 8 & 11: customer, provider, admin all see paid consistently';
end $$;

rollback;
