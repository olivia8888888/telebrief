# TeleBrief — Telegram triage on Even Realities G2

**Track 01 · Messaging & News** — Heads Up: Even Realities Hackathon (Nov 23–29, 2026).
Also eligible for the **Best Telegram integration** special prize.

> Your Telegram, triaged in 30 seconds — glance at what matters, approve an
> AI-drafted reply with one tap, never touch your phone.

## The problem

Telegram is where work and communities happen, but every check means pulling
out a phone — dozens of times a day, often when hands or eyes are busy:
walking, cooking, commuting, mid-conversation.

## How it works

1. **Digest.** Open TeleBrief and the glasses show a ranked list of your
   unread chats — one line each (≤ 63 chars). Ranking is a deterministic
   triage score (mentions, questions, deadline words, who is waiting on
   whom), never an LLM guess.
2. **Drafts.** Open a chat and the backend has already drafted 2–3 replies
   from the thread context. Tap one.
3. **Confirm.** Nothing sends without the confirm screen. One tap on
   "Send" and the reply goes out through the Telegram API; one more tap
   returns to the digest, where the next chat is one tap away.
4. **Dictate (optional).** Long-press instead and speak; speech-to-text
   turns it into a draft that still passes through the same confirm screen.
5. **Channels.** A digest mode condenses each subscribed channel to a
   3-line brief; one tap saves a post to Saved Messages.

Budget math, kept honest: ~7 seconds per chat (open 1 + read 3 + pick 2 +
confirm 1), so the top 4 chats clear in under 30 seconds.

## Architecture

The glasses run no code. TeleBrief is three layers:

```
 Telegram account/bot API          Even Hub SDK (Bluetooth)
        |                                 |
        v                                 v
 +------------------+   HTTP    +----------------------+
 | Backend (Node)   | <-------- | Glasses app (Vite+TS)|
 | - core pipeline  |           | - renders state      |
 | - LLM drafting   |           | - forwards gestures  |
 | - STT endpoint   |           +----------------------+
 +------------------+
        ^
        |  core/ — platform-independent, shared by both sides
        |  triage (deterministic) · state machine · drafts · adapters
```

- `core/` — platform-independent TypeScript. Triage scoring, the session
  state machine (`idle → digest → thread → draftPicker → confirmSend →
  sending → sent`, plus dictation and channel branches), draft prompt
  building + template fallback, and port interfaces for Telegram / LLM /
  STT with mock implementations. No SDK, Telegram, or provider imports.
- `server/` — zero-dependency Node HTTP backend hosting the pipeline:
  `/digest`, `/thread/:id`, `/drafts`, `/send`, `/stt`, `/channels`.
  `TELEBRIEF_MODE=mock` runs fully on seeded data; `live` wires real
  adapters (env-configured, see BLOCKERS.md).
- `app/` — the Even Hub glasses app (Vite + TypeScript +
  `@evenrealities/even_hub_sdk`). Renders machine state on the 576×288
  monochrome display; handles the SDK event envelopes (including the
  `CLICK_EVENT = 0` protobuf trap — see `app/src/events.ts`).

## Run it

```bash
npm test            # core test suite (20 checks)
npm run demo        # narrated mock session — the demo video's script
npm run server      # backend on :8787 (mock mode)
cd app && npm install && npm run dev        # glasses app on :5173
npx evenhub-simulator http://localhost:5173 # in a second shell
```

No Telegram account, LLM key, or glasses are needed for any of the above.

## Safety & privacy

- Credentials live only in the backend's environment — never in the app,
  never in this repo (the repo is secret-scanned before submission).
- Message content is fetched per session and not persisted.
- Sending always requires the on-glasses confirm tap; AI drafts and
  dictated transcripts alike pass through it.
- No money surface at all: no funds are held, moved, or advised on.

## What existed before Nov 23, 2026

Only research: an internal prep pack (competition analysis and the
TeleBrief concept, Nov 20) and the official Even Hub templates, which were
read for SDK reference. **All code in this repository was written during
the hackathon week, starting Nov 23.** The glasses app follows the
structure of the official `minimal`/`asr` templates but is original code.

## API feature requests (for the submission form)

1. Even Hub SDK: a first-class list-container helper in the templates —
   every real app needs lists, none of the four templates demonstrates one.
2. Even Hub SDK: long-press events deserve a documented, typed envelope
   path alongside click/double-click.
3. Telegram Bot API: bots cannot read a user's existing chats, which
   forces account-API pairing for inbox-style apps; a scoped,
   user-consented read grant for bots would remove the riskiest step.
4. Even Hub simulator: a headless/CI mode (the automation API is a good
   start) so teams can screenshot and test without a desktop session.
5. Even Hub simulator: a long-press action in the automation API
   (up/down/click/double-click exist; long-press — the temple touchpad's
   main "hold" gesture — cannot be driven at all), and a documented
   list-container upgrade path (the current upgrade method accepts a list
   only as part of a full page rebuild; a targeted "replace this list"
   call would remove a whole class of rebuild bugs).

## Status — verified Nov 28, 2026 (simulator, seed data)

- `npm test`: **20/20 pass**. `npm run build` clean; `evenhub pack`
  produces `telebrief-final.ehpk` (41,343 bytes, SDK 0.0.16).
- Scripted simulator run-through (`verify-run.sh`, screenshots in
  `verify-1128/`): digest → thread → drafts → confirm → send → skip →
  channels → brief → save → inbox zero → channels. Console clean
  (no errors). Full evidence log: `VERIFY-1128.md`.
- Demo video `demo-video/telebrief-demo.mp4` (1:39, ≤ 3:00), recorded
  from the simulator screen with ffmpeg; seed data only, no real account.
- Known simulator limits, verified: list items are capped at **63 bytes**
  (a 64-char line fails the whole page rebuild); list swipes move the
  highlight inside the firmware and never reach the app, so lists that
  need an exit carry a "Back to digest" row; the automation API has no
  long-press action, so the hold-to-dictate path is exercised through the
  "Dictate my own" picker entry (same state, same audio call) and the
  long-press envelope decode is unit-tested with synthetic events.
- Live-account pass is still open (needs the paired account + bot token
  in the backend env; see BLOCKERS.md). The mock path above is what the
  video and screenshots show, and they are labelled as such.

## Sources

- Hackathon page: https://dorahacks.io/hackathon/even-realities/detail
- Even Hub docs: https://hub.evenrealities.com/docs
- Official templates: https://github.com/even-realities/evenhub-templates
- SDK: https://www.npmjs.com/package/@evenrealities/even_hub_sdk
- Full rule verification notes: `docs/official-rules-verified-2026-11-23.md`
