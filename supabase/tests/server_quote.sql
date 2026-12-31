\set ON_ERROR_STOP on
\o /dev/null
reset role;
create function pg_temp.q(s service_type, l numeric) returns int language plpgsql as $$
declare v int; begin
  insert into requests(customer_id,service,litres,location,quote_amount_paise,scheduled_for)
  values ('00000000-0000-0000-0000-000000000002',s,l,st_point(78,17)::geography,1,now()+interval '1 day')
  returning quote_amount_paise into v; return v; end $$;
select ok(pg_temp.q('petrol',5)=57645, '0011 petrol price ignores browser amount');
select ok(pg_temp.q('towing',null)=90295, '0011 towing price matches pricing.ts');
