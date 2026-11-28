#!/usr/bin/env bash
# Demo-video driver v2: drives the simulator through the PLAN script beats
# while ffmpeg records the Xvfb screen. Run AFTER ffmpeg starts.
# Assumes a fresh simulator (digest at top) on :99 / :9898.
# Queue is [Anna, Studio Ops, Mum]: after the Studio dictated send, Mum
# is still waiting — the video must clear Mum before inbox zero.
set -u
SIM=http://127.0.0.1:9898
tap() { # tap <action> <hold_seconds>
  curl -s -X POST "$SIM/api/input" -H 'content-type: application/json' -d "{\"action\":\"$1\"}" > /dev/null
  sleep "$2"
}
hold() { sleep "$1"; }

echo "beat: digest"
hold 5
echo "beat: open Anna"
tap click 5
echo "beat: drafts"
tap click 5
echo "beat: pick draft 2 -> confirm"
tap down 0.8
tap click 5
echo "beat: send"
tap click 4
echo "beat: digest -> Studio thread"
tap click 2
tap click 4
echo "beat: Studio drafts"
tap click 3
echo "beat: dictate my own -> listening"
tap down 0.8; tap down 0.8; tap down 0.8
tap click 5
echo "beat: STT -> dictated confirm"
tap click 5
echo "beat: send dictated"
tap click 4
echo "beat: digest -> Mum thread"
tap click 2
tap click 4
echo "beat: Mum drafts"
tap click 3
echo "beat: pick draft 1 -> confirm"
tap click 4
echo "beat: send -> all caught up"
tap click 4
echo "beat: inbox zero"
tap click 4
echo "beat: channels"
tap click 4
echo "beat: brief"
tap click 5
echo "beat: save"
tap click 5
echo "done"
