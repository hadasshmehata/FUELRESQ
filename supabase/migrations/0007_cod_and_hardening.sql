-- Additive Phase 7 migration: COD payment lifecycle + journey share revocation RPC (0001-0006 untouched).
begin;

-- 1. Extend payments for COD confirmation tracking
alter table payments drop constraint if exists payments_status_check;
alter table payments add constraint payments_status_check
  check (status in ('pending','processing','succeeded','paid','failed','cancelled','refunded'));

alter table payments
  add column confirmed_by uuid references profiles,
  add column confirmed_at timestamptz;

drop index if exists payments_one_succeeded_per_request;
create unique index payments_one_active_per_request
  on payments (request_id)
  where status in ('pending','succeeded','paid');

-- 2. Update create_simulated_payment so COD (cash) starts as 'pending'
create or replace function create_simulated_payment(rid uuid, pay_method text, fail_sim boolean default false)
returns table(payment_id uuid, tx_ref text, status text, amount_paise int)
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ declare
  r requests;
  calc_paise int;
  new_status text;
  pid uuid;
  tref text;
begin
  if pay_method not in ('upi','card','cash') then
    raise exception 'invalid payment method' using errcode = 'check_violation';
  end if;
  select * into r from requests where id = rid for update;
  if not found or r.customer_id <> auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if r.status = 'cancelled' then
    raise exception 'cannot pay for cancelled request' using errcode = 'check_violation';
  end if;

  calc_paise := case
    when r.service = 'petrol' then coalesce(round(r.litres * 10500)::int, 52500)
    when r.service = 'diesel' then coalesce(round(r.litres * 9400)::int, 47000)
    else 39900
  end;

  if pay_method = 'cash' then
    if fail_sim then
      raise exception 'COD cannot fail at initiation' using errcode = 'check_violation';
    end if;
    new_status := 'pending';
    tref := 'COD-PENDING-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  else
    new_status := case when fail_sim then 'failed' else 'succeeded' end;
    tref := 'SIM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  end if;

  insert into payments(request_id, amount_paise, simulated, method, status, tx_ref)
  values (rid, calc_paise, true, pay_method, new_status, tref)
  returning id into pid;

  perform audit('simulated_payment ' || rid || ' ' || pay_method || ' ' || new_status || ' ' || tref);
  return query select pid, tref, new_status, calc_paise;
end $$;

-- 3. Authorized provider/assignee confirms COD receipt after request completion
create function confirm_cod_payment(rid uuid)
returns table(payment_id uuid, tx_ref text, status text, confirmed_at timestamptz)
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ declare
  r requests;
  p payments;
  new_ref text;
  ts timestamptz;
begin
  select * into r from requests where id = rid for update;
  if not found then
    raise exception 'request not found' using errcode = 'check_violation';
  end if;
  if not (
    manages(r.provider_id, r.service)
    or (r.assignee_id = auth.uid() and r.provider_id = my_provider())
  ) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if r.status <> 'completed' then
    raise exception 'request must be completed before confirming COD' using errcode = 'check_violation';
  end if;

  select * into p from payments pm
  where pm.request_id = rid and pm.method = 'cash' and pm.status = 'pending'
  for update;
  if not found then
    raise exception 'no pending COD payment for this request' using errcode = 'check_violation';
  end if;

  new_ref := 'COD-PAID-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  ts := now();
  update payments pm
  set status = 'paid', tx_ref = new_ref, confirmed_by = auth.uid(), confirmed_at = ts
  where pm.id = p.id;

  perform audit('cod_confirmed ' || rid || ' ' || new_ref);
  return query select p.id, new_ref, 'paid'::text, ts;
end $$;

-- 4. Revoke journey share RPC + public token lookup (returns only non-sensitive status when active)
create function revoke_journey_share(share_id uuid) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ begin
  update journey_shares set revoked = true
  where id = share_id and owner_id = auth.uid();
  if not found then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  perform audit('revoke_journey_share ' || share_id);
end $$;

revoke execute on function confirm_cod_payment(uuid), revoke_journey_share(uuid)
  from public, anon, authenticated;
grant execute on function confirm_cod_payment(uuid), revoke_journey_share(uuid)
  to authenticated;

commit;
