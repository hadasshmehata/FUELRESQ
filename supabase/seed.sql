-- DEMO DATA ONLY. Create the *@demo.test users first. Safe to run again.
insert into providers(id, name, location, verified, available) values
 ('10000000-0000-0000-0000-000000000001','DEMO Fuel Point (not real)', st_point(78.4867,17.3850)::geography, true, true),
 ('10000000-0000-0000-0000-000000000002','DEMO Roadside Garage (not real)', st_point(78.4900,17.3900)::geography, true, true)
on conflict (id) do nothing;
insert into provider_services values
 ('10000000-0000-0000-0000-000000000001','petrol'),('10000000-0000-0000-0000-000000000001','diesel'),
 ('10000000-0000-0000-0000-000000000002','breakdown'),('10000000-0000-0000-0000-000000000002','tyre'),
 ('10000000-0000-0000-0000-000000000002','battery'),('10000000-0000-0000-0000-000000000002','towing')
on conflict do nothing;

update profiles p set role = v.role::user_role
from auth.users u, (values ('bunk@demo.test','bunk_worker'),('delivery@demo.test','delivery'),
  ('mechanic@demo.test','mechanic'),('admin@demo.test','admin')) v(email, role)
where u.id = p.id and u.email = v.email;

insert into provider_members
select u.id, v.pid::uuid from auth.users u join (values
  ('bunk@demo.test','10000000-0000-0000-0000-000000000001'),
  ('delivery@demo.test','10000000-0000-0000-0000-000000000001'),
  ('mechanic@demo.test','10000000-0000-0000-0000-000000000002')) v(email, pid) on u.email = v.email
on conflict (user_id) do update set provider_id = excluded.provider_id;

-- Should list all five accounts with their roles
select u.email, p.role from auth.users u join profiles p on p.id = u.id where u.email like '%@demo.test' order by 1;
