-- The simulated price is computed by the database; any amount sent by the browser is replaced.
-- Keep in step with frontend/src/lib/pricing.ts. Existing rows are not changed.
begin;
create function set_server_quote() returns trigger language plpgsql set search_path = public, pg_temp as
$$ declare base numeric; fee numeric; begin
  base := case new.service::text
    when 'petrol' then 105 * new.litres when 'diesel' then 94 * new.litres
    when 'tyre' then 299 when 'battery' then 349 when 'breakdown' then 399 when 'towing' then 799 end;
  fee := case when new.service::text in ('breakdown','towing') then 99 else 49 end;
  new.quote_amount_paise := round((round(base, 2) + fee + round(fee * 0.05, 2)) * 100);
  return new;
end $$;
revoke execute on function set_server_quote() from public, anon, authenticated;
create trigger zz_server_quote before insert on requests for each row execute function set_server_quote();
commit;
notify pgrst, 'reload schema';
