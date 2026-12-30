-- Read-only. On an existing database, run BEFORE 0002/0003. Rows 1 and 2 must be 0 or 0002 will stop.
select 'non-demo or unlabelled providers' as problem, count(*) from providers where not is_demo or name not like 'DEMO %'
union all select 'requests missing provider/assignee, or non-demo', count(*) from requests where not is_demo
  or (status::text in ('accepted','en_route','arrived','completed') and to_jsonb(requests)->>'provider_id' is null)
  or (status::text in ('en_route','arrived','completed') and to_jsonb(requests)->>'assignee_id' is null)
union all select 'fuel without quantity or service with quantity (0003 flags these)', count(*) from requests
  where (service::text in ('petrol','diesel')) <> (litres is not null)
union all select 'FR-05 text length violations (must be 0 before 0004)',
  (select count(*) from profiles where length(full_name) > 120
     or (phone is not null and length(trim(phone)) not between 3 and 20)
     or length(trim(language)) not between 2 and 16)
  + (select count(*) from vehicles where length(trim(registration)) not between 2 and 32)
  + (select count(*) from providers where length(trim(name)) not between 2 and 120)
  + (select count(*) from trusted_contacts where length(trim(name)) not between 1 and 100
     or length(trim(phone)) not between 3 and 20)
  + (select count(*) from reviews where comment is not null and length(comment) > 1000)
  + (select count(*) from complaints where length(trim(body)) not between 5 and 2000);
