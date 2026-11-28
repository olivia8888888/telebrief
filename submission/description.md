# TeleBrief — DoraHacks submission description (final, Nov 28)

Paste into the DoraHacks project description field. ~350 words.

---

## TeleBrief — your Telegram, triaged in 30 seconds, without touching your phone

**The problem.** Telegram is where work and communities happen — but every
check means pulling out a phone, dozens of times a day, often when hands or
eyes are busy: walking, cooking, commuting, mid-conversation. The phone is
also a trap: you open Telegram to answer one message and resurface ten
minutes later from three other apps.

**Who it's for.** Anyone whose Telegram is a real inbox — founders,
community managers, freelancers, and people who run group chats and channels
from their phone all day. If you triage messages between tasks, TeleBrief
is the fastest loop you can run.

**How it works.** Open TeleBrief on your Even Realities G2 and the glasses
show a ranked digest of your unread chats — one line each, ordered by a
deterministic triage score (mentions, questions, deadline words, who is
waiting on whom), never an LLM guess. Tap a chat; the backend has already
drafted 2–3 replies from the thread context. Tap one, confirm, and it sends
— the next chat is one tap away. About 7 seconds a chat, so the top four
clear in under 30 seconds. Two more paths cover the rest of the inbox: hold
to dictate and your words become a draft that still passes the same confirm
screen, and a channel mode condenses each subscribed channel to a 3-line
brief, with one tap to save a post to Saved Messages. When the queue is
empty the glasses say so — "Inbox zero. Nothing needs you right now." — and
offer the channel digests instead of a dead end.

**Safety, by design.** Nothing ever sends without the on-glasses confirm
tap — AI drafts and dictated words alike. Credentials live only in your own
backend's environment, never in the app or the repo; message content is
fetched per session and not persisted. There is no money surface at all: no
funds held, moved, or advised on.

**Track.** Track 01 — Messaging & News. Also eligible for the Best Telegram
integration special prize.

**Launch path.** The repo is public and the backend is a zero-dependency
Node service: run it on any VPS, point the glasses app at it, pair your
Telegram account once (or use a bot), and it works. The next steps are a
hosted backend option for non-technical users and a shared-triage mode for
small teams. The business is the hosted tier — the glasses app and the core
pipeline stay open.

**What the demo shows.** The video and screenshots are recorded in the Even
Hub simulator on seed data (no real account): the full loop — digest,
drafts, confirm, send, skip, dictation, channel brief, save, inbox zero —
with a clean console. The live-account pass is the remaining step before
launch; the code path is identical, only the adapter changes.

---

## API feature requests (≤ 5, for the submission form)

1. Even Hub SDK: a first-class list-container helper in the templates —
   every real app needs lists, none of the four templates demonstrates one.
2. Even Hub SDK: long-press events deserve a documented, typed envelope
   path alongside click/double-click.
3. Telegram Bot API: bots cannot read a user's existing chats, which forces
   account-API pairing for inbox-style apps; a scoped, user-consented read
   grant for bots would remove the riskiest step.
4. Even Hub simulator: a headless/CI mode (the automation API is a good
   start) so teams can screenshot and test without a desktop session.
5. Even Hub simulator: a long-press action in the automation API
   (up/down/click/double-click exist; long-press — the temple touchpad's
   main "hold" gesture — cannot be driven at all), and a documented
   list-container upgrade path (the current upgrade method accepts a list
   only as part of a full page rebuild; a targeted "replace this list" call
   would remove a whole class of rebuild bugs).

## Submission checklist (dry run, Nov 28)

- [ ] Public repo — **NOT created yet.** Create the public repo under
  olivia8888888 (name `telebrief`), push the final state, then tick this.
- [x] `.ehpk` built: `telebrief-final.ehpk` (41,343 bytes, SDK 0.0.16)
- [x] Demo video ≤ 3:00: `demo-video/telebrief-demo.mp4` (1:39)
- [x] 6 screenshots: `submission/screenshots/01–06`
- [x] Description final: this file
- [x] README final (incl. pre-Nov-23 declaration): `README.md`
- [x] API requests ≤ 5: above (also in README)
- [x] Secret scan clean: see `VERIFY-1128.md`
- [ ] DoraHacks project entry created (hackathon page + builder e11der) —
  **NOT verified as existing** (see VERIFY-1128.md §5). Create it in the
  Nov 29 sitting, then attach the repo + video + .ehpk and submit.
- [ ] Submit clicked by 公主 on her DoraHacks account — **Nov 29, by 20:00 CST**
