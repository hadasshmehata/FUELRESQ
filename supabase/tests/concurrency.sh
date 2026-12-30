#!/bin/sh
# Two real sessions race. Run after rls.sql, audit.sql, and audit_fixes.sql on database $1
db=$1; q(){ psql -qtA -d $db -v ON_ERROR_STOP=1 "$@"; }
P=10000000-0000-0000-0000-000000000001
as(){ echo "set role authenticated; select set_config('test.uid','00000000-0000-0000-0000-00000000000$1',false);"; }
new(){
  q -c "delete from requests where customer_id='00000000-0000-0000-0000-000000000001' and service='petrol' and status in ('submitted','accepted','en_route','arrived')" >/dev/null
  q -c "insert into requests(customer_id,service,litres,location,provider_id) values('00000000-0000-0000-0000-000000000001','petrol',1,st_point(78.48,17.38)::geography,'$P') returning id"
}
race(){ # label, first user, first sql, second user, second sql
  q -c "$(as $2) begin; $3; select pg_sleep(1.5); commit;" >/dev/null 2>&1 & a=$!
  sleep 0.5
  err=$(q -c "$(as $4) $5;" 2>&1 >/dev/null)
  rc=$?
  if [ $rc -eq 0 ]; then second=ok; else second=refused; fi
  wait $a; first=$?
}
check(){ if [ "$1" = "$2" ]; then echo "NOTICE:  PASS $3"; else echo "FAIL $3 ($1, wanted $2)"; exit 1; fi; }
check_err(){
  echo "$err" | grep -qF "$1" || { echo "FAIL $2 (unexpected error: $err)"; exit 1; }
  echo "NOTICE:  PASS $2 (error matched: $1)"
}

r=$(new); race x 4 "select accept_request('$r')" 4 "select accept_request('$r')"
check "$first $second" "0 refused" "two simultaneous accepts: one wins"
check_err "request is accepted" "second accept gets specific state error"
check "$(q -c "select count(*) from request_events where request_id='$r' and status='accepted'")" 1 "accepted logged once"

r=$(new); race x 1 "select cancel_request('$r')" 4 "select accept_request('$r')"
check "$second $(q -c "select status from requests where id='$r'")" "refused cancelled" "cancel first: accept refused"
check_err "request is cancelled" "accept after cancel gets specific state error"

r=$(new); race x 4 "select accept_request('$r')" 1 "select cancel_request('$r')"
check "$second $(q -c "select status from requests where id='$r'")" "ok cancelled" "accept first: customer can still cancel"

r=$(new); race x 3 "select admin_set_verified('$P',false)" 4 "select accept_request('$r')"
check "$second" "refused" "accept during suspension refused"
check_err "provider not verified, unavailable, or outside service radius" "accept during suspension gets specific verification error"

# FR-03: concurrent duplicate unscheduled inserts for same customer + service
q -c "update providers set verified=true, available=true where id='$P'" >/dev/null
q -c "delete from requests where customer_id='00000000-0000-0000-0000-000000000001' and service='petrol' and status in ('submitted','accepted','en_route','arrived')" >/dev/null
race x 1 "insert into requests(service,litres,location,provider_id) values('petrol',1,st_point(78.48,17.38)::geography,'$P')" \
       1 "insert into requests(service,litres,location,provider_id) values('petrol',2,st_point(78.48,17.38)::geography,'$P')"
check "$first $second" "0 refused" "FR-03 concurrent duplicate unscheduled inserts: one wins"
check_err "open unscheduled request already exists for this service" "FR-03 duplicate insert gets specific advisory-lock error"
