-- Additive Second Audit remediation migration (0001-0007 remain untouched).
begin;

-- 1. Persist selected vehicle, payment method, and authoritative quote on requests
alter table requests
  add column if not exists vehicle_id uuid references vehicles(id) on delete set null,
  add column if not exists payment_method text not null default 'upi' check (payment_method in ('upi','card','cash')),
  add column if not exists quote_amount_paise int check (quote_amount_paise > 0),
  add column if not exists quote_expires_at timestamptz;

grant insert (vehicle_id, payment_method, quote_amount_paise, quote_expires_at) on requests to authenticated;

create or replace function check_request_vehicle_and_quote()
returns trigger
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ begin
  if new.vehicle_id is not null then
    if not exists (select 1 from vehicles v where v.id = new.vehicle_id and v.owner_id = coalesce(new.customer_id, auth.uid())) then
      raise exception 'vehicle not owned by customer' using errcode = 'insufficient_privilege';
    end if;
  end if;
  if new.quote_expires_at is not null and new.quote_expires_at < now() then
    raise exception 'quote expired; recalculate before submitting' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger trg_check_request_vehicle_and_quote
  before insert on requests
  for each row execute function check_request_vehicle_and_quote();

-- 2. Server-side atomic default vehicle setter
create or replace function set_default_vehicle(vid uuid)
returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ begin
  if not exists (select 1 from vehicles where id = vid and owner_id = auth.uid()) then
    raise exception 'vehicle not found or not owned' using errcode = 'insufficient_privilege';
  end if;
  update vehicles set is_default = false where owner_id = auth.uid() and is_default = true;
  update vehicles set is_default = true where id = vid and owner_id = auth.uid();
end $$;

-- 3. Update create_simulated_payment to prefer stored quote_amount_paise (keeps 0007 COD pending behavior)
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

  calc_paise := coalesce(
    r.quote_amount_paise,
    case
      when r.service = 'petrol' then coalesce(round(r.litres * 10500)::int, 52500) + 4900
      when r.service = 'diesel' then coalesce(round(r.litres * 9400)::int, 47000) + 4900
      else 39900
    end
  );

  if pay_method = 'cash' then
    if fail_sim then
      raise exception 'COD cannot fail online simulation' using errcode = 'check_violation';
    end if;
    new_status := 'pending';
    tref := 'COD-PENDING-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  else
    new_status := case when fail_sim then 'failed' else 'succeeded' end;
    tref := 'SIM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  end if;

  insert into payments(request_id, amount_paise, simulated, method, status, tx_ref)
  values (rid, calc_paise, true, pay_method, new_status, tref)
  returning id into pid;

  perform audit('simulated_payment ' || rid || ' ' || new_status || ' ' || tref);
  return query select pid, tref, new_status, calc_paise;
end $$;

-- 4. Persisted request reviews
create table if not exists request_reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references requests on delete cascade,
  customer_id uuid not null default auth.uid() references profiles on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now()
);

alter table request_reviews enable row level security;
create policy reviews_owner_select on request_reviews for select
  using (customer_id = auth.uid() or is_admin());
grant select on request_reviews to authenticated;

create or replace function submit_request_review(rid uuid, stars int, body text default null)
returns uuid
language plpgsql security definer set search_path = public, extensions, pg_temp as
$$ declare
  r requests;
  rev_id uuid;
begin
  if stars < 1 or stars > 5 then
    raise exception 'rating must be 1..5' using errcode = 'check_violation';
  end if;
  select * into r from requests where id = rid;
  if not found or r.customer_id <> auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if r.status <> 'completed' then
    raise exception 'can review completed requests only' using errcode = 'check_violation';
  end if;
  insert into request_reviews(request_id, customer_id, rating, comment)
  values (rid, auth.uid(), stars, nullif(trim(coalesce(body, '')), ''))
  returning id into rev_id;
  perform audit('submit_review ' || rid || ' stars=' || stars);
  return rev_id;
end $$;

-- 5. Public journey-share token lookup (returns non-PII active status & expiry only)
create or replace function get_public_journey_share(share_token uuid)
returns table(active boolean, expires_at timestamptz)
language sql stable security definer set search_path = public, extensions, pg_temp as
$$
  select (not js.revoked and js.expires_at > now()) as active, js.expires_at
  from journey_shares js
  where js.token = share_token
  limit 1;
$$;
grant execute on function get_public_journey_share(uuid) to anon, authenticated;

-- 6. Scoped provider queue RPC (no customer PII, strictly provider-staff scoped)
create or replace function provider_assigned_requests()
returns table(
  id uuid,
  service text,
  litres numeric,
  status text,
  payment_method text,
  quote_amount_paise int,
  payment_status text,
  tx_ref text,
  created_at timestamptz
)
language sql stable security definer set search_path = public, extensions, pg_temp as
$$
  select
    r.id,
    r.service::text,
    r.litres,
    r.status::text,
    r.payment_method,
    r.quote_amount_paise,
    p.status as payment_status,
    p.tx_ref,
    r.created_at
  from requests r
  left join lateral (
    select pm.status, pm.tx_ref
    from payments pm
    where pm.request_id = r.id
    order by pm.created_at desc
    limit 1
  ) p on true
  where (
    exists (
      select 1 from provider_members pm
      where pm.provider_id = r.provider_id and pm.user_id = auth.uid()
    )
    or r.assignee_id = auth.uid()
    or is_admin()
  )
  and r.status in ('submitted','accepted','en_route','arrived','completed')
  order by r.created_at desc
  limit 50;
$$;

commit;
