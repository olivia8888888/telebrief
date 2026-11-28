# TeleBrief — verification log, Nov 28, 2026 (all times CST)

## What was fixed (the 9 gaps from SELF-CHECK-1124 §3, all closed)

| # | Gap | Fix | Evidence |
|---|-----|-----|----------|
| 1 | Native list containers unwired (tap picked the next item, opened the wrong chat) | `rebuildPageContainer` with the native list + non-capture hint text container; `onListTap` uses the firmware-reported `currentSelectItemIndex` | v2 run: `listTap 0/1/2/3` all opened the tapped item; `s5-confirm` shows draft 2 after down+click |
| 2 | S3 draft picker was a shell | Real `POST /drafts` call, template fallback labelled `source: 'template'`, all rows have onTap (draft / Dictate my own / Skip chat) | `s3-drafts` shows the 3 backend drafts + 2 mode rows; `s3-drafts-mum` same for Mum |
| 3 | S4 dictation entry + recording | Long-press decode (LONG_PRESS_EVENT=9 / RELEASE=10, SDK 0.0.16); `bridge.audioControl(true, AudioInputSource.Glasses)`; STT via `POST /stt` with mock transcript fallback | `s4-dictating` (Listening…), `s5-dictated` ("Friday 3pm works for me, see you there.") |
| 4 | S1 → S7 (OPEN_CHANNELS had no trigger) | "Channels - digests" row at the end of the digest list dispatches `OPEN_CHANNELS` | v2 run: down+click on Channels → `s7-channels` |
| 5 | S8 channel brief had no data source | `SELECT_CHANNEL` + `GET /channels`; briefs summarised to 3 lines each | `s8-brief` (Product News, 3 lines), `s8-saved` (hint flips to "Saved to Saved Messages") |
| 6 | S9 empty-box exit | Tap in inbox-zero dispatches `OPEN_CHANNELS` → S7 | `s9-zero` → `s9-to-channels` (S7) |
| 7 | S5 "Back to drafts" not tappable | Confirm screen is a 2-item list; index 1 dispatches `BACK` | `s5-confirm` shows the row; state machine test covers the transition |
| 8 | Backend integration (was seeds-only) | Real calls: `GET /digest`, `GET /thread/:id`, `POST /drafts`, `POST /send`, `POST /stt`, `GET /channels`, `POST /channels/save`. `BACKEND_BASE` stays `localhost:8787`; no production origin written anywhere. **Two fixes found while verifying:** (a) the server had no CORS headers, so the WebView fetch failed — added `Access-Control-Allow-Origin: *` + OPTIONS handler (local mock backend; a deployed backend should restrict this); (b) list items are capped at **63 bytes** by the firmware — a 64-char digest line failed the whole page rebuild, so `MAX_LINE_CHARS` is now 63 everywhere | Console: `[telebrief] digest from backend: 3 chats`; CORS preflight returns 204 |
| 9 | Build failure (top-level await in main.ts) | `app/vite.config.ts` with `build.target: 'esnext'` | `npm run build` clean; `evenhub pack app.json dist` → `telebrief-final.ehpk` (41,343 bytes) |

Two more bugs found by the v2 run and fixed the same day:

- **scrollTop double-BACK**: sequential `if`s on a mutated state took S8 → S7 → digest in one swipe. Now an `else-if` chain; one swipe = one step back (`s7-after-back` proves it).
- **S7 had no exit**: list swipes move the highlight inside the firmware and never reach the app, so a swipe-up cannot leave a list. The channel list now ends with a **"Back to digest"** row (`s7-after-back` shows it; the v2 run used it to return).

## Verification runs

- `npm test`: **20/20 pass** (was 13; added: channel-list back row + state round-trip).
- `npm run build`: clean (12 modules, 99.07 kB JS).
- `evenhub pack app.json dist`: `telebrief-final.ehpk`, 41,343 bytes (SDK 0.0.16; CLI stamps min_app_version 2.2.10 over app.json's 2.0.0 — CLI handles it, app.json left as-is per SELF-CHECK §2).
- Scripted simulator run (`verify-run.sh`, v2): 19 steps, screenshots in
  `verify-1128/` (`.png` = composited 2×, `.raw.png` = raw framebuffer).
  Console: **clean, zero errors**. Backend digest confirmed ("digest from
  backend: 3 chats"). Events observed: `listTap 0×6, 1×2, 2×1, 3×1`,
  `scrollBottom ×1` (skip), `scrollTop ×1` (back), `tap ×7`.
- Every screenshot in `verify-1128/` was eye-checked. The v1 run caught the
  two bugs above; the v2 run passes end to end.

## Demo video

`demo-video/telebrief-demo.mp4` — **1:39 (98.7 s), 527 KB, 1272×576, 10 fps**.
Recorded with `ffmpeg -f x11grab` from the Xvfb screen (display :99),
cropped to the glasses panel (636×288 → 2× nearest-neighbour). Hook card
(4 s) + simulator recording (88 s) + closing card (6 s). Seed data only,
no real account; labelled as such on both cards.

Deviations from the PLAN script, all honest, all disclosed:
- Hook says "3 chats waiting" (the seed data's real count), not "47 unread".
- The video shows the "Dictate my own" tap path, not a long-press: the
  simulator automation API has no long-press action, so a hold cannot be
  driven. The long-press envelope decode is unit-tested with synthetic
  events and the dictation state + audio call are the same either way.
- After "Sent." the video shows the tap back to the digest; the next chat
  does not auto-load (one tap to digest, one more to the next thread).

## Materials (all in `submission/`)

- 6 screenshots (`submission/screenshots/01–06`): digest, draft picker,
  sent confirmation, dictated draft, channel brief, inbox zero — per
  PLAN's list.
- `submission/description.md`: DoraHacks description (problem / who / how /
  track, launch path, safety story) + the 5 API feature requests + a
  dry-run checklist.
- README final: test count 20, new "Status — verified Nov 28" section,
  the "next chat loads automatically" wording corrected to the real flow,
  5th API request added.

## Secret scan (Nov 28, before submission)

- Work tree: no Telegram bot-token pattern (`\d{9}:…`), no high-entropy
  strings in source (one hit = a comment divider). Only env-var *names*
  (`LLM_API_KEY`, `TELEGRAM_BOT_TOKEN`, `STT_API_KEY`) appear as strings.
- Git history (1 commit, `1653a64`): same — names only, no values.
- No `.env` file exists in the repo; `.env` / `.env.*` / `*.ehpk` are
  gitignored. The bot token was never touched (it lives in the vault).
- Working tree is uncommitted (Nov 28 work) — commit + push is a Nov 29
  sitting item (see below).

## §5 — DoraHacks project-entry check (read-only, Nov 28)

- Hackathon page is live:
  https://dorahacks.io/hackathon/even-realities/detail — $10,000 USDT +
  G2, Track 01 Messaging & News, Best Telegram $1,000, deadline
  Nov 29 23:59 Dubai = **Nov 30 03:59 CST**. Submission needs a public
  repo + ≤ 3-min video + description + ≤ 5 feature requests + optional
  `.ehpk`.
- **No public trace of a TeleBrief project entry under builder `e11der`
  was found** (web search for "TeleBrief e11der" / "TeleBrief"
  site:dorahacks.io returned nothing; the builder profile page
  https://dorahacks.io/builder/e11der could not be fetched — HTTP 405).
  This is absence of evidence, not proof it is missing — but the entry
  must be treated as **not verified / probably not created** and built in
  the Nov 29 sitting.
- The TeleBrief GitHub repo is also not created yet (no repo under
  olivia8888888 named `telebrief`).

## Still open (needs 公主, Nov 29 sitting)

1. **Create the public repo** `telebrief` under olivia8888888 on her Mac
   (empty, no README), commit + push this working tree from her Mac
   terminal (GitHub rule: pushes go from her Mac only).
2. **Create the DoraHacks project entry** on her DoraHacks account
   (e11der): join the Even Realities hackathon, create the project, attach
   repo + `demo-video/telebrief-demo.mp4` + `telebrief-final.ehpk` +
   description + 5 API requests.
3. **Click submit by Nov 29 20:00 CST** (hard deadline Nov 30 03:59 CST).
4. Optional, not blocking: the live-account pass (pair the Telegram
   account + bot token in the backend env) — the submission is valid on
   the simulator path as labelled; live data would strengthen it.
