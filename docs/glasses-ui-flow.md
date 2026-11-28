# TeleBrief — glasses UI flow (576 × 288, monochrome green)

Design rules that apply to every screen:

- **One thing per screen, a few words.** Body text ≤ 240 chars (single-screen budget); list lines ≤ 63 chars (firmware limit); at most 20 list items.
- **ASCII only.** The firmware font silently drops glyphs outside its set, so no arrows, checkmarks, or curly quotes anywhere on the glasses. (This doc uses plain hyphens for the same reason.)
- **Exactly one event-capture container per page.**
- **Gestures:** swipe = scroll the list / move through text · tap = select or confirm · double-tap = **exit the app** (platform convention, root-level, always live) · long-press = dictate (thread and draft screens).
- Screen copy below is the exact copy implemented in `app/src/render.ts`.

## S0 — Launch

- Container: text (event capture).
- Copy: `TeleBrief` / `Loading your inbox...`
- What happens: the backend session starts; the ranked queue arrives; S1 renders. If the queue is empty, S9 renders instead.
- State machine: `idle` --OPEN--> `digest` (or --EMPTY--> `inboxZero`).

## S1 — Digest list (the 30-second inbox)

- Container: list (native, scrollable). Items = one per queued chat, then one mode item.
- Example items (from the seeded demo data; char counts verified by tests):
  - `Anna - "Can we move the viewing to Friday 3pm? He can only do...` (63)
  - `Studio Ops - "Can you send the new price list today? The cli...` (63)
  - `Mum - "Dinner at ours on Sunday? Your sister is coming too."` (60)
  - `Channels - digests`
- Hint line: `Tap a chat to open it`
- Order is the triage order (urgency score, deterministic — see `core/triage.ts`). Urgency is shown by order, not by labels: the top of the list is what needs you.
- Gestures: swipe scrolls; tap an item opens S2; tap `Channels - digests` opens S7.
- State machine: `digest` --SELECT_CHAT--> `thread`; --OPEN_CHANNELS--> `channelList`.

## S2 — Thread view

- Container: text (event capture, scrollable overflow).
- Copy pattern: `<chat title>` newline `<latest incoming message, capped at 240 chars total screen>`.
- Hint: `Tap: drafts - Hold: dictate - Swipe dn: skip`
- Gestures: tap -> S3 (drafts load); long-press -> S4 (dictation); swipe down -> skip this chat, back to S1 at the next chat (or S9 if none left).
- State machine: `thread` --DRAFTS_READY--> `draftPicker`; --DICTATE_START--> `dictating`; --SKIP--> `digest`/`inboxZero`.

## S3 — Draft picker

- Container: list. Items:
  1. draft 1 (AI or template, ≤ 63 chars on the list line; full text is what gets sent)
  2. draft 2
  3. draft 3
  4. `Dictate my own`
  5. `Skip chat`
- Hint: `Tap a draft to use it`
- Drafts are drafted by the backend LLM from the thread context (2–3 options: agree / adjust / clarify). With no LLM key configured, labelled template drafts keep the loop working — the picker looks identical.
- Gestures: tap a draft -> S5; tap `Dictate my own` -> S4; tap `Skip chat` -> S1 (next chat).
- State machine: `draftPicker` --PICK_DRAFT--> `confirmSend`; --DICTATE_START--> `dictating`; --SKIP--> `digest`/`inboxZero`.

## S4 — Dictation

- Container: text (event capture).
- Copy while listening: `Listening...` / `Speak now, tap when done.`
- Hint: `Tap: use this - your words, your send`
- The mic streams PCM (16 kHz, s16le, mono) to the backend STT endpoint; the transcript becomes the draft and lands on S5 for confirmation — dictated text is never sent without the confirm screen.
- Gestures: tap = stop and use the transcript.
- State machine: `dictating` --DICTATE_DONE--> `confirmSend`; (STT failure) --BACK--> `draftPicker`.

## S5 — Confirm send (the only screen that can send)

- Container: list with 2 items:
  1. `Send: <draft text, truncated to fit the line>`
  2. `Back to drafts`
- Hint: `Nothing sends without this tap`
- Gestures: tap item 1 -> sends via the Telegram API -> S6 (or S10 on failure); tap item 2 -> S3.
- State machine: `confirmSend` --CONFIRM--> `sending` --SEND_OK--> `sent` / --SEND_FAIL--> `error`.

## S6 — Sent confirmation

- Container: text.
- Copy: `Sent.` / `Next chat coming up.` (or `All caught up.` when the queue is done)
- Gestures: tap -> next chat's S2, or S9 when the queue is exhausted.
- State machine: `sent` --OPEN--> `digest` (then SELECT_CHAT) / --> `inboxZero`.

## S7 — Channel list

- Container: list. One item per subscribed channel, e.g. `Product News`, `Dubai Events`, plus a final `Back to digest` row.
- Hint: `Tap a channel for its brief`
- Gestures: tap a channel -> S8; tap `Back to digest` -> S1. (List swipes move the highlight inside the firmware and never reach the app, so a swipe-up cannot be the exit from this list — that is why the back row exists.)
- State machine: `channelList` --SELECT_CHANNEL--> `channelBrief`; --BACK--> `digest`.

## S8 — Channel brief

- Container: text (event capture).
- Copy pattern: `<channel title>` + exactly 3 lines, each ≤ 63 chars, e.g.:
  - `G2 developer portal opens beta uploads for all hackathon team...`
  - `Firmware 2.1 adds long-press events on the temple touchpad.`
  - `Community call on Friday: what makes a glanceable app, with t...`
- Hint: `Tap: save top post - Swipe up: back`
- Gestures: tap = save the top post to Saved Messages (confirmation is the hint flash on re-render); swipe up = back to S7.
- State machine: `channelBrief` --SAVE_POST--> `channelBrief`; --BACK--> `channelList`.

## S9 — Inbox zero

- Container: text.
- Copy: `Inbox zero.` / `Nothing needs you right now.`
- Hint: `Double-tap: exit`
- From here the user can still open S7 (channels) — a session gesture defined in the app shell — or exit.

## S10 — Send failed

- Container: text.
- Copy: `Send failed.` / `<short error, capped>`
- Hint: `Tap: retry - Swipe up: back to drafts`
- State machine: `error` --RETRY--> `sending`; --BACK--> `draftPicker`.

## Timing budget (the "30 seconds" claim, kept honest)

Per chat: open 1s + read 3s + pick draft 2s + confirm 1s = **7s** (`core/triage.ts`, `PER_CHAT_SECONDS`). Four chats ≈ 28s. The digest header never promises more than the queue math supports; the session plan reports `chatsIn30Seconds` from the same constant the tests assert.
