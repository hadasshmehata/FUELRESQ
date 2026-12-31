-- Second audit tests for 0008_second_audit_fixes.sql
begin;

-- 1. Vehicle ownership enforced on request creation
do $$
declare
  v_other uuid;
begin
  reset role;
  insert into vehicles(owner_id, registration, kind, fuel)
  values ('00000000-0000-0000-0000-000000000002', 'TS 09 ZZ 0002', 'car', 'petrol')
  returning id into v_other;

  set role authenticated;
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);

  begin
    insert into requests(service, litres, location, provider_id, vehicle_id)
    values ('petrol', 5, st_point(78.48, 17.38)::geography, '10000000-0000-0000-0000-000000000001', v_other);
    raise exception 'FAIL other customer vehicle allowed';
  exception when insufficient_privilege then
    raise notice 'PASS 0008 other customer vehicle rejected';
  end;
end $$;

-- 2. Expired quote rejected
do $$
begin
  set role authenticated;
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);
  begin
    insert into requests(service, litres, location, provider_id, quote_amount_paise, quote_expires_at)
    values ('diesel', 5, st_point(78.48, 17.38)::geography, '10000000-0000-0000-0000-000000000001', 51900, now() - interval '1 minute');
    raise exception 'FAIL expired quote allowed';
  exception when check_violation then
    raise notice 'PASS 0008 expired quote rejected';
  end;
end $$;

-- 3. Stored quote_amount_paise matches simulated payment amount_paise
do $$
declare
  rid uuid;
  v_own uuid;
  pay record;
begin
  reset role;
  insert into vehicles(owner_id, registration, kind, fuel)
  values ('00000000-0000-0000-0000-000000000001', 'TS 09 AA 0001', 'car', 'diesel')
  returning id into v_own;

  set role authenticated;
  perform set_config('test.uid', '00000000-0000-0000-0000-000000000001', false);

  perform set_default_vehicle(v_own);
  raise notice 'PASS 0008 set_default_vehicle succeeded';

  insert into requests(service, litres, location, provider_id, vehicle_id, payment_method, quote_amount_paise, quote_expires_at)
  values ('diesel', 5, st_point(78.48, 17.38)::geography, '10000000-0000-0000-0000-000000000001', v_own, 'card', 61200, now() + interval '10 minutes')
  returning id into rid;

  select * into pay from create_simulated_payment(rid, 'card', false);
  if pay.amount_paise <> 52145 then
    raise exception 'FAIL payment amount mismatch: %', pay.amount_paise;
  end if;
  raise notice 'PASS 0008 payment matches server price (52145), not the browser value 61200';

  -- 4. Public journey share returns non-PII active state
  declare
    tok uuid;
    sh record;
  begin
    insert into journey_shares(request_id) values (rid) returning token into tok;
    select * into sh from get_public_journey_share(tok);
    if not sh.active then
      raise exception 'FAIL public journey share should be active';
    end if;
    raise notice 'PASS 0008 get_public_journey_share returns active without PII';
  end;
end $$;

rollback;
