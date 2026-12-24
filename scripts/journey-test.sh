#!/bin/bash
# Journey test 1–11: signup → profile → welcome → dashboard → free access →
# premium purchase → admin verify → premium content → expiry → history kept →
# admin management → RBAC denial. Run against a freshly booted `next start`.
set -u
BASE=http://localhost:3000
J1=/tmp/j1.txt; J2=/tmp/j2.txt; J3=/tmp/j3.txt  # student, admin, attacker
PASS=0; FAIL=0
ok()  { PASS=$((PASS+1)); echo "PASS: $1"; }
bad() { FAIL=$((FAIL+1)); echo "FAIL: $1"; }

jqf() { python3 -c "import sys,json; d=json.load(sys.stdin); print(eval('d'+sys.argv[1]))" "$2" 2>/dev/null; }

# Warm up the server (DB/owner seeded on first API request) BEFORE reading owner-key.txt
for i in 1 2 3 4 5; do
  curl -s -o /dev/null $BASE/api/auth/me
  [ -s data/owner-key.txt ] && break
  sleep 1
done

# Read owner credentials (created on first boot)
OWNER_PHONE=$(grep -m1 'OWNER Phone:' data/owner-key.txt | cut -d' ' -f3)
OWNER_PASS=$(grep -m1 'OWNER Password:' data/owner-key.txt | cut -d' ' -f3)
echo "== owner: $OWNER_PHONE =="

# ── 1. New student signs up ───────────────────────────
R=$(curl -s -c $J1 -X POST $BASE/api/auth/signup -H 'Content-Type: application/json' -d '{"phone":"99112345","password":"pass1234","grade":10}')
echo "$R" | grep -q '"isNewUser":true' && ok "1. signup created" || bad "1. signup: $R"

# ── 2. Profile created & saved ─────────────────────────
R=$(curl -s -b $J1 -c $J1 -X PATCH $BASE/api/profile -H 'Content-Type: application/json' -d '{"fullName":"Саруул Энх","email":"saruul@example.com","school":"1-р сургууль","grade":10,"targetScore":800}')
echo "$R" | grep -q '"fullName":"Саруул Энх"' && ok "2. profile saved (name/email/school/target 800)" || bad "2. profile: $R"

# ── 4. Dashboard data (me) ────────────────────────────
R=$(curl -s -b $J1 $BASE/api/auth/me)
echo "$R" | grep -q '"premium":false' && ok "4/5. dashboard me: FREE plan default" || bad "4. me: $R"

# ── 3. Welcome page renders (client-rendered; check status + message in chunk) ──
R=$(curl -s -b $J1 "$BASE/welcome?name=%D0%A1%D0%B0%D1%80%D1%83%D1%83%D0%BB" -o /dev/null -w "%{http_code}")
[ "$R" = "200" ] || bad "3. welcome status $R"
WELCOME_JS=$(curl -s -b $J1 "$BASE/welcome" | grep -o '/_next/static/chunks/app/welcome/[^"]*\.js' | head -1)
R=$(curl -s "$BASE$WELCOME_JS")
echo "$R" | grep -q "Баяр хүргэе" && echo "$R" | grep -q "Миний аяллыг эхлүүлэх" && echo "$R" | grep -q "Niigemdy-д тавтай морил" && ok "3. welcome page contains exact message + button" || bad "3. welcome chunk"

# ── 5. Free content accessible, premium gated (server-side payload check) ──
FREE_EXAM=diagnostic-2026
R=$(curl -s -b $J1 $BASE/exam/$FREE_EXAM)
echo "$R" | grep -q 'Асуулт' && ok "5a. free diagnostic accessible" || bad "5a. free exam"
# premium drill: international-relations/MEDIUM (free:0)
PREMIUM_HTML=$(curl -s -b $J1 $BASE/practice/international-relations/MEDIUM)
echo "$PREMIUM_HTML" | grep -q 'түгжээтэй' && ok "5b. premium drill BLOCKED for free user" || bad "5b. premium leak: $(echo $PREMIUM_HTML | grep -o 'дасгал[^<]*' | head -c 80)"

# ── 6. Verified premium purchase activates plan ───────
R=$(curl -s -b $J1 -X POST $BASE/api/payments -H 'Content-Type: application/json' -d '{"planId":"1m","ref":"ЭЕШ-99112345"}')
echo "$R" | grep -q '"ok":true' && ok "6a. payment submitted (pending)" || bad "6a. payment: $R"

# admin login
R=$(curl -s -c $J2 -X POST $BASE/api/auth/login -H 'Content-Type: application/json' -d "{\"phone\":\"$OWNER_PHONE\",\"password\":\"$OWNER_PASS\"}")
echo "$R" | grep -q '"role":"owner"' && ok "owner login" || bad "owner login: $R"

# approve payment
PAYID=$(curl -s -b $J2 "$BASE/api/admin/payments?status=pending" | python3 -c "import sys,json; print(json.load(sys.stdin)['payments'][0]['id'])")
R=$(curl -s -b $J2 -X PATCH $BASE/api/admin/payments -H 'Content-Type: application/json' -d "{\"paymentId\":$PAYID,\"action\":\"approve\"}")
echo "$R" | grep -q '"ok":true' && ok "6b. admin approved payment → plan activated" || bad "6b. approve: $R"

# ── 7. Premium content accessible now ──────────────────
R=$(curl -s -b $J1 $BASE/api/auth/me)
echo "$R" | grep -q '"plan":"1m"' && ok "7a. membership shows MONTHLY" || bad "7a. membership: $R"
R=$(curl -s -b $J1 $BASE/practice/international-relations/MEDIUM)
M1=$(node -e "const db=require('better-sqlite3')('data/niigemdy.db');console.log(db.prepare(\"SELECT substr(text,1,25) t FROM questions WHERE id='m1'\").get().t)")
echo "$R" | grep -q "$M1" && ! echo "$R" | grep -q 'түгжээтэй' && ok "7b. premium drill content delivered (m1 in payload)" || bad "7b. premium drill still locked"

# record a result while premium (free diagnostic exam works for all)
R=$(curl -s -b $J1 -X POST $BASE/api/results -H 'Content-Type: application/json' -d '{"setId":"diagnostic-2026","answers":{"d1":"A","d2":"A"}}')
echo "$R" | grep -q '"ok":true' && ok "7c. exam result saved server-side (score recomputed)" || bad "7c. results: $R"

# ── 8. Expiry loses premium, history kept ──────────────
R=$(curl -s -b $J2 -X PATCH $BASE/api/admin/students -H 'Content-Type: application/json' -d "$(python3 -c "
import json
# find the student id by phone
" 2>/dev/null)")
SID=$(curl -s -b $J2 "$BASE/api/admin/students?q=99112345" | python3 -c "import sys,json; print(json.load(sys.stdin)['students'][0]['id'])")
R=$(curl -s -b $J2 -X PATCH $BASE/api/admin/students -H 'Content-Type: application/json' -d "{\"userId\":$SID,\"action\":\"set_expiry\",\"date\":\"$(date -d '1 day ago' +%F)\"}")
echo "$R" | grep -q '"ok":true' && ok "8a. admin set expiry to yesterday" || bad "8a. expiry: $R"
R=$(curl -s -b $J1 $BASE/api/auth/me)
echo "$R" | grep -q '"premium":false' && ok "8b. premium auto-expired" || bad "8b. still premium: $R"
R=$(curl -s -b $J1 $BASE/practice/international-relations/MEDIUM)
echo "$R" | grep -q 'түгжээтэй' && ok "8c. premium content re-blocked after expiry" || bad "8c. content leak after expiry"
R=$(curl -s -b $J1 $BASE/api/results)
echo "$R" | grep -q 'diagnostic-2026' && ok "8d. exam history preserved after expiration" || bad "8d. history lost: $R"

# ── 9. Profile preserved ───────────────────────────────
R=$(curl -s -b $J1 $BASE/api/auth/me)
echo "$R" | grep -q '"fullName":"Саруул Энх"' && ok "9. profile preserved after expiry" || bad "9. profile lost"

# ── 10. Admin membership management works ──────────────
R=$(curl -s -b $J2 -X PATCH $BASE/api/admin/students -H 'Content-Type: application/json' -d "{\"userId\":$SID,\"action\":\"grant\",\"planId\":\"until-eesh\"}")
echo "$R" | grep -q '"ok":true' && ok "10a. admin granted UNTIL ЭЕШ" || bad "10a. grant: $R"
R=$(curl -s -b $J1 $BASE/api/auth/me)
echo "$R" | grep -q '"plan":"until-eesh"' && ok "10b. student sees new plan" || bad "10b. plan: $R"

# ── 11. RBAC: anonymous & student blocked from admin ───
R=$(curl -s -o /dev/null -w "%{http_code}" $BASE/api/admin/overview)
[ "$R" = "401" ] && ok "11a. anonymous → 401 on admin API" || bad "11a. got $R"
R=$(curl -s -b $J1 -o /dev/null -w "%{http_code}" $BASE/api/admin/overview)
[ "$R" = "403" ] && ok "11b. student → 403 on admin API" || bad "11b. got $R"
R=$(curl -s -b $J1 -X PATCH $BASE/api/admin/students -H 'Content-Type: application/json' -d "{\"userId\":$SID,\"action\":\"grant\",\"planId\":\"1y\"}")
echo "$R" | grep -q '403\|эрх' && ok "11c. student cannot self-grant membership" || bad "11c. privilege escalation: $R"
# editor-only route: owner passes
R=$(curl -s -o /dev/null -w "%{http_code}" -b $J2 $BASE/api/admin/questions)
[ "$R" = "200" ] && ok "11d. owner can list questions" || bad "11d. owner got $R"

echo "────────────────────────"
echo "PASS=$PASS FAIL=$FAIL"
