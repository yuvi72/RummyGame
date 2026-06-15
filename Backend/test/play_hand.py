#!/usr/bin/env python3
"""
play_hand.py — Drive a full Texas Hold'em hand against the running emulator.

Creates 3 authenticated players, seeds a poker room, deals, then plays
checks/calls through every street to showdown and asserts the outcome
(streets dealt, pot settled, chips conserved, hole cards revealed).

Prereq: emulators running (functions, database, auth) under project demo-rummy.
Usage: python3 play_hand.py [roomId]
"""
import json, sys, urllib.request, urllib.error

DB = "http://127.0.0.1:9000"
NS = "demo-rummy-default-rtdb"
PROJECT = "demo-rummy"
AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake"
FN = f"http://127.0.0.1:5001/{PROJECT}/us-central1"
ROOM = int(sys.argv[1]) if len(sys.argv) > 1 else 800
START_CHIPS = 1000


def post(url, body, headers=None):
    data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"Content-Type": "application/json", **(headers or {})})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


def db_put(path, body):
    data = json.dumps(body).encode()
    req = urllib.request.Request(f"{DB}/{path}.json?ns={NS}", data=data, method="PUT",
                                 headers={"Authorization": "Bearer owner", "Content-Type": "application/json"})
    urllib.request.urlopen(req).read()


def db_get(path):
    req = urllib.request.Request(f"{DB}/{path}.json?ns={NS}", headers={"Authorization": "Bearer owner"})
    return json.loads(urllib.request.urlopen(req).read().decode())


def signup(email):
    _, r = post(AUTH, {"email": email, "password": "pass123", "returnSecureToken": True})
    return r["idToken"], r["localId"]


def call(fn, token, data):
    return post(f"{FN}/{fn}", {"data": data}, {"Authorization": f"Bearer {token}"})


# 1. Three players.
players = {}
for i, pid in enumerate(["p1", "p2", "p3"]):
    tok, uid = signup(f"{pid}_r{ROOM}@test.com")
    players[pid] = {"token": tok, "uid": uid, "seat": i}

# 2. Seed room (host = p1).
db_put(f"room/{ROOM}", {
    "roomId": ROOM, "gameType": "poker", "status": "waiting", "playerCount": 3,
    "hostUid": players["p1"]["uid"], "createdAt": "now",
    "blinds": {"smallBlind": 10, "bigBlind": 20},
    "players": {
        pid: {"userId": p["uid"], "userName": pid.upper(), "connected": True,
              "dropped": False, "ready": True, "seatIndex": p["seat"], "chips": START_CHIPS}
        for pid, p in players.items()
    },
})

# 3. Deal.
code, r = call("startPokerHand", players["p1"]["token"], {"roomId": ROOM})
assert r.get("result", {}).get("ok"), f"deal failed: {r}"
print(f"deal -> {r['result']}")

uid_to_pid = {p["uid"]: pid for pid, p in players.items()}

# 4. Play to completion with simple check/call logic.
phases_seen = []
for step in range(40):
    room = db_get(f"room/{ROOM}")
    if room["status"] == "ended":
        break
    phase = room.get("phase")
    if phase not in phases_seen:
        phases_seen.append(phase)
    active = room["activePlayer"]
    to_call = (room.get("currentBet", 0)) - (room["players"][active].get("currentBet", 0))
    action = "check" if to_call == 0 else "call"
    code, r = call("playerAction", players[active]["token"], {"roomId": ROOM, "action": action})
    assert r.get("result", {}).get("ok"), f"action {action} by {active} failed: {r}"

room = db_get(f"room/{ROOM}")
priv = db_get(f"roomPrivate/{ROOM}")

# 5. Assertions.
passed, failed = 0, 0
def check(label, cond):
    global passed, failed
    print(("  ✓ " if cond else "  ✗ ") + label)
    if cond: passed += 1
    else: failed += 1

print("phases seen:", phases_seen)
print("result:", json.dumps(room.get("result"), indent=None))
total_chips = sum(p["chips"] for p in room["players"].values())
community = room.get("communityCards") or []
result = room.get("result") or {}
winners = result.get("winnersByPot", [{}])[0].get("winners", [])
winner_revealed = all("holeCards" in room["players"][w] for w in winners)

check("hand ended", room["status"] == "ended")
check("5 community cards dealt", len(community) == 5)
check("reached showdown", phase_ok := (room.get("phase") == "showdown"))
check("chips conserved (== 3000)", total_chips == 3 * START_CHIPS)
check("a result with winners exists", len(winners) >= 1)
check("pot fully distributed (a winner gained chips)",
      any(room["players"][w]["chips"] > START_CHIPS - 20 for w in winners) or len(winners) == 3)
check("winners' hole cards revealed publicly", winner_revealed)

print(f"\nPASS={passed} FAIL={failed}")
sys.exit(0 if failed == 0 else 1)
