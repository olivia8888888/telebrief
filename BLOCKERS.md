# BLOCKERS — what needs 公主 vs what the agent does alone

Updated 2026-11-28. Rule for this project: zero fees, no account is
registered by the agent, nobody is contacted by the agent.

## Status Nov 28 — all 9 gaps from SELF-CHECK-1124 §3 closed, verified in the simulator (see VERIFY-1128.md)

- Build + pack clean (`telebrief-final.ehpk`, 41,343 bytes, SDK 0.0.16);
  20/20 tests; scripted run-through passes end to end, console clean;
  demo video 1:39; 6 screenshots; description + README + 5 API requests final.
- Two findings from verification are now standing facts: list items are
  capped at **63 bytes** (a 64-char line fails the whole page rebuild);
  list swipes never reach the app, so the channel list ends with a
  "Back to digest" row.
- **Still not verified as existing (Nov 29 sitting):** the DoraHacks
  project entry under builder e11der, and the public `telebrief` repo
  under olivia8888888. Both must be created before the submit click.

## Needs 公主 (all in her Nov 23 batch-registration sitting unless noted)

1. **DoraHacks: register + join the hackathon + create the solo team /
   project entry.** Blocks: the official submission itself (it attaches
   to the project entry), and asking questions in the hackathon chat.
2. **GitHub account** (already in the Nov 23 batch). Blocks: hosting the
   **public** repository the submission requires. Local git work proceeds
   meanwhile; the push happens the moment the account exists.
3. **Telegram bot via @BotFather — BOT CREATED 2026-11-24 02:36 by her**
   (name TeleBrief, username @TeleBriefE11derBot, t.me/TeleBriefE11derBot).
   Still open: the token handover through a secure channel. The first token
   appeared in a chat screenshot on creation night; Muse recommended
   revoking it, she decided on 2026-11-24 to keep it as-is (her call, risk
   stated once, not to be re-raised). If the bot ever shows abnormal
   activity, revoke-then is the first move. The token goes only into
   the backend environment — never into the repo (rules forbid committed
   secrets; the repo is secret-scanned before submission). Blocks:
   bot-mode live path (sending, bot-visible chats).
4. **Telegram account pairing code (Nov 24, one code, one time)** if
   account mode is used to read her real chats. Blocks: the scored demo
   path — judging criterion 3 now explicitly rewards "real accounts and
   data, not mocks", so the live read path should be her real account.
5. **LLM API access decision.** Real AI drafts need a provider key
   (e.g. an LLM API account in her name, or an existing key she points
   to). Registering an API account is an account action → hers.
   Until then: labelled template drafts keep the full loop working.
   Same class of item: **STT provider** (Whisper API / Deepgram / …) for
   live dictation; until then the STT endpoint is proven on recorded
   audio + mock transcript.
6. **Nov 29: the submission click-through** from her DoraHacks account
   (everything staged and paste-ready by Nov 28; zero work if the
   account session is available to the agent, otherwise one guided
   sitting).
7. **One question in the hackathon chat** right after registration:
   "Is the Demo Day demo optional for winners who cannot attend?" —
   screenshot the organizers' answer. (Needs her DoraHacks account;
   1 minute, can be done by the agent through her session if available.)

## The agent does alone (no account, no fee, no contact)

- Everything in this repo: core logic, tests, backend, glasses app,
  mock mode, UI copy, docs, local git history, secret scans.
- Installing public npm packages (SDK, CLI, simulator, Vite, TypeScript).
- Reading official public docs/pages; verifying Telegram API
  reachability from this machine (no account needed for a reachability
  check).
- Running the simulator and its HTTP automation API for scripted
  run-throughs; recording and editing the ≤3-minute demo video;
  capturing the 6 screenshots.
- Drafting the DoraHacks description, README, and the ≤5 API feature
  requests — all paste-ready for her Nov 29 sitting.

## Open technical unknowns (agent verifies Nov 24, no input needed)

- **Simulator on this headless Linux VM:** the simulator is a
  desktop-oriented tool; whether it runs here (or needs a virtual
  display) is untested. Fallbacks if it cannot: run it against the dev
  server from another desktop session, or drive its HTTP automation API
  for screenshots and record the video from the automation surface.
- **`app.json` network permission format:** external calls must be
  whitelisted in `app.json` (per the hackathon page and prep research),
  but the exact `permissions` entry format is not shown in the official
  minimal template (it ships `"permissions": []`). To confirm from the
  Even Hub docs during wiring — the app must not hard-code a guessed
  format.
- **Telegram API reachability from this network** (api.telegram.org):
  check on Nov 24 before committing to a live-first demo plan; mock mode
  remains the fallback so the demo never depends on it.
