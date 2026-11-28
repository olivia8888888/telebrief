#!/usr/bin/env bash
# TeleBrief scripted simulator run-through (Nov 28 verification, v2).
# Flow notes (learned from the v1 run):
# - After S6 Sent, one tap lands on the digest; a second tap opens the
#   next thread. The state machine has no sent->thread shortcut.
# - Up/down on a LIST moves the highlight inside the firmware and sends
#   the app no event; only a click reports the index. So selecting row N
#   is "down x N, click".
# - Up on a TEXT container is scrollTop (one step back); S7 is exited
#   via its "Back to digest" row, not a swipe.
# Run with backend (:8787), vite (:5173) and simulator (:9898) up.
set -u
OUT="${1:-$HOME/workspace/goals/ai/even-telebrief/verify-1128}"
SIM=http://127.0.0.1:9898
mkdir -p "$OUT"

shot() { # shot <name>
  curl -s "$SIM/api/screenshot/glasses" -o "$OUT/$1.raw.png"
  python3 - "$OUT/$1.raw.png" "$OUT/$1.png" <<'EOF'
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
bg = Image.new('RGBA', im.size, (0, 0, 0, 255))
out = Image.alpha_composite(bg, im).convert('RGB')
out = out.resize((out.width * 2, out.height * 2), Image.NEAREST)
out.save(dst)
EOF
  echo "shot: $1"
}

input() { # input <action> [wait_seconds]
  curl -s -X POST "$SIM/api/input" -H 'content-type: application/json' -d "{\"action\":\"$1\"}" > /dev/null
  sleep "${2:-1.2}"
}

echo "== ping =="
curl -s "$SIM/api/ping"; echo
sleep 4

echo "== S1 digest =="
shot s1-digest
echo "== click -> S2 Anna thread =="
input click 1.5
shot s2-thread-anna
echo "== click -> S3 draft picker =="
input click 1.5
shot s3-drafts
echo "== down, click -> pick draft 2, S5 confirm =="
input down 0.8
input click 1.5
shot s5-confirm
echo "== click Send -> S6 sent =="
input click 1.5
shot s6-sent
echo "== click -> digest (Studio next) =="
input click 1.5
shot s1-digest-2
echo "== click -> S2 Studio Ops thread =="
input click 1.5
shot s2-thread-studio
echo "== down (swipe dn) -> skip to digest at Mum =="
input down 1.5
shot s1-digest-after-skip
echo "== down, click -> Channels -> S7 =="
input down 0.8
input click 1.5
shot s7-channels
echo "== click -> S8 Product News brief =="
input click 1.5
shot s8-brief
echo "== click -> save top post =="
input click 1.5
shot s8-saved
echo "== up -> back to S7 (single step) =="
input up 1.2
shot s7-after-back
echo "== down x2, click Back to digest -> S1 =="
input down 0.8; input down 0.8
input click 1.5
shot s1-digest-after-channels
echo "== click -> S2 Mum thread =="
input click 1.5
shot s2-thread-mum
echo "== click -> S3 drafts =="
input click 1.5
shot s3-drafts-mum
echo "== down x3, click -> Dictate my own -> S4 =="
input down 0.8; input down 0.8; input down 0.8
input click 1.5
shot s4-dictating
echo "== click -> STT -> S5 dictated confirm =="
input click 2
shot s5-dictated
echo "== click Send -> S6 (All caught up) =="
input click 1.5
shot s6-sent2
echo "== click -> inbox zero S9 =="
input click 1.5
shot s9-zero
echo "== click S9 -> S7 channels (gap 6) =="
input click 1.5
shot s9-to-channels

echo "== console errors (audioControl warnings excluded) =="
ERR=$(curl -s "$SIM/api/console" | grep -E 'uncaught|unhandledrejection|\[fetch\]|Error' | grep -v 'audioControl' || true)
if [ -z "$ERR" ]; then echo "PASS: console clean"; else echo "FAIL: console errors:"; echo "$ERR"; fi

echo "== console evidence =="
curl -s "$SIM/api/console" > "$OUT/console.json"
grep -o 'digest from backend: [0-9]* chats' "$OUT/console.json" | head -1
grep -o '\[evt\] [a-zA-Z]* [0-9]*' "$OUT/console.json" | sort | uniq -c
grep -o '\[evt\] [a-zA-Z]*' "$OUT/console.json" | sort | uniq -c
