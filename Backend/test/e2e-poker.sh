#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# e2e-poker.sh — End-to-end smoke test for poker Cloud Functions against the
# running Firebase Emulator Suite. Seeds a room, calls functions as an
# authenticated host, and asserts the security model (hidden hole cards,
# server-authoritative writes).
#
# Prereq: emulators running ->
#   cd Backend && ./functions/node_modules/.bin/firebase \
#     emulators:start --only functions,database,auth --project demo-rummy
#
# IMPORTANT EMULATOR GOTCHAS (learned the hard way):
#  • Rules bind to the "<project>-default-rtdb" namespace. Always pass
#    ?ns=demo-rummy-default-rtdb — the bare "demo-rummy" namespace is OPEN.
#  • REST auth: a user's ID token MUST go in the ?auth=<token> query param.
#    "Authorization: Bearer <token>" is treated as an ADMIN token and bypasses
#    rules. "Authorization: Bearer owner" = admin (used here only for seeding).
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

DB=http://127.0.0.1:9000
NS=demo-rummy-default-rtdb
PROJECT=demo-rummy
SU="http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake"
FN_BASE="http://127.0.0.1:5001/${PROJECT}/us-central1"
ROOM=${1:-790}

pass=0; fail=0
expect () { # label actual expected
  if [ "$2" = "$3" ]; then echo "  ✓ $1"; pass=$((pass+1));
  else echo "  ✕ $1 (got '$2', expected '$3')"; fail=$((fail+1)); fi
}

# 1. Host user in the Auth emulator
H=$(curl -s -X POST "$SU" -H "Content-Type: application/json" \
  -d "{\"email\":\"host_${ROOM}@test.com\",\"password\":\"pass123\",\"returnSecureToken\":true}")
TOKEN=$(echo "$H" | python3 -c "import sys,json;print(json.load(sys.stdin)['idToken'])")
HUID=$(echo "$H" | python3 -c "import sys,json;print(json.load(sys.stdin)['localId'])")

# 2. Seed a 3-player poker room (admin via Bearer owner)
curl -s -X PUT "$DB/room/${ROOM}.json?ns=$NS" -H "Authorization: Bearer owner" \
  -H "Content-Type: application/json" -d "{
  \"roomId\":${ROOM},\"gameType\":\"poker\",\"status\":\"waiting\",\"playerCount\":3,
  \"hostUid\":\"$HUID\",\"createdAt\":\"now\",\"blinds\":{\"smallBlind\":10,\"bigBlind\":20},
  \"players\":{
    \"p1\":{\"userId\":\"$HUID\",\"userName\":\"Host\",\"connected\":true,\"dropped\":false,\"ready\":true,\"seatIndex\":0,\"chips\":1000},
    \"p2\":{\"userId\":\"uid_p2\",\"userName\":\"Bob\",\"connected\":true,\"dropped\":false,\"ready\":true,\"seatIndex\":1,\"chips\":1000},
    \"p3\":{\"userId\":\"uid_p3\",\"userName\":\"Cara\",\"connected\":true,\"dropped\":false,\"ready\":true,\"seatIndex\":2,\"chips\":1000}
  }}" >/dev/null

# 3. startPokerHand as host
DEAL=$(curl -s -X POST "$FN_BASE/startPokerHand" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d "{\"data\":{\"roomId\":${ROOM}}}")
echo "startPokerHand -> $DEAL"

code () { curl -s -o /dev/null -w "%{http_code}" "$DB/$1.json?ns=$NS&auth=$TOKEN"; }
wcode () { curl -s -o /dev/null -w "%{http_code}" -X PUT "$DB/$1.json?ns=$NS&auth=$TOKEN" -H "Content-Type: application/json" -d "$2"; }
oread () { curl -s "$DB/$1.json?ns=$NS" -H "Authorization: Bearer owner"; }

echo "Assertions:"
expect "deal succeeded"                "$(echo "$DEAL" | python3 -c 'import sys,json;print(json.load(sys.stdin)["result"]["ok"])')" "True"
expect "pot = 30 (SB10+BB20)"          "$(oread room/${ROOM}/pot)" "30"
expect "phase = pre-flop"              "$(oread room/${ROOM}/phase | tr -d '\"')" "pre-flop"
expect "no public hole cards"          "$(oread room/${ROOM}/players/p1/holeCards)" "null"
expect "own hole cards readable"       "$(code roomPrivate/${ROOM}/$HUID/holeCards)" "200"
expect "opponent hole cards hidden"    "$(code roomPrivate/${ROOM}/uid_p2/holeCards)" "401"
expect "private deck hidden"           "$(code roomPrivate/${ROOM}/_deck)" "401"
expect "public room readable"          "$(code room/${ROOM}/pot)" "200"
expect "client write to poker denied"  "$(wcode room/${ROOM}/pot 9999)" "401"

echo "───────────────────────────"
echo "PASS=$pass FAIL=$fail"
[ "$fail" -eq 0 ]
