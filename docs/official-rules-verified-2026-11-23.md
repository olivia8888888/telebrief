# Official rules — re-verified 2026-11-23

Sources (public, official only):
- Hackathon page: https://dorahacks.io/hackathon/even-realities/detail (page copy crawled 2026-11-22 14:11 UTC; read 2026-11-23)
- Developer docs overview: https://hub.evenrealities.com/docs (read 2026-11-23)
- Official templates repo: https://github.com/even-realities/evenhub-templates (`minimal` and `asr` templates + repo README, read as text 2026-11-23)

## Confirmed facts (current page)

- **Organizers:** Even Realities × TVM Ventures × Daos Hub. Online, worldwide, teams of 1–4, one team per person.
- **Build week:** Nov 23–29, 2026. Kickoff Nov 23, 12:00 Dubai time (GMT+4) = **16:00 CST Nov 23**.
- **Submission deadline: Nov 29, 23:59 Dubai time (GMT+4) = Nov 29, 19:59 UTC = Nov 30, 03:59 CST.** The page's event metadata independently confirms the end: `2026-11-29T19:59:00.000Z`.
- **Judging:** Nov 30 – Dec 1; finalists announced after judging. **Demo Day Dec 3, 14:00–18:00 GMT+4**, Daos Hub Dubai, finalists may demo remotely.
- **Prizes ($10,000 USDT total):** Grand $2,000 + 2 pairs G2 · 1st in each of 4 tracks $1,250 + 1–2 pairs · 2nd in each track **$375** · **Best Telegram integration $1,000** (any track) · Community Partner Award up to $500 (see below). One cash prize per project (highest applies, next project moves up). Cash in USDT within 7 days of Demo Day; G2 units are refurbished, standard lenses, shipped worldwide.
- **Tracks:** pick a main track; up to **2 tracks** allowed if the app genuinely connects apps from several. Track 01 Messaging & News apps: **Telegram (accounts, bots, channels, Mini Apps), Discord, Slack** — unchanged. Only apps listed in the entered track(s) qualify.
- **Submission package:** (1) public GitHub/GitLab repo with a README explaining setup; (2) demo video ≤ 3 minutes, simulator or G2; (3) short description — problem, who it is for, how it works, track; (4) **feature requests: up to 5 things the used APIs were missing**; (5) optional `.ehpk`.
- **Hard rules:** build during the hackathon (open-source libs/APIs fine; README must state what existed before Nov 23); only listed apps; money safety (testnet/paper/read-only, never hold user funds, no financial advice, never commit API keys/secrets); respect integrated services' terms and the privacy of people whose messages are shown.

## Judging criteria — CURRENT weights (page, 2026-11-23)

1. **Usefulness on G2 — 25%** ("solves a real everyday moment, works at a glance and hands-free")
2. **Read and write — 20%** ("a short phrase, one tap or the ring, with smart defaults or AI drafts instead of long dictation")
3. **Technical execution — 20%** ("works end to end **on real accounts and data, not mocks**; reliable, clean code, easy to set up from the README")
4. **UX for display and voice — 15%** ("clear on a 576 × 288 monochrome display, natural by voice")
5. **Business potential and safety — 20%** ("real users and demand, a clear path to launch in Even Hub, careful with data and money")

## Differences vs the 2026-11-20 prep pack (important)

| Item | Prep pack (Nov 20) | Current page (Nov 23) | Consequence |
|---|---|---|---|
| Deadline in CST | Nov 30, 03:59 CST | **Same** (Nov 29 23:59 GMT+4) | The "Nov 29, 20:00 CST" figure circulating in our plan overview is **not** the official deadline — it is 7h59m early. We keep it as the internal submission target; the official deadline is the backstop. |
| Usefulness weight | 30% | **25%** | Slightly less weight on the moment itself. |
| Read & write weight | 25% | **20%** | Same direction. |
| Business & safety weight | 10% | **20%** | Doubled. The README/submission must carry a real launch path (Even Hub listing) and an explicit safety/privacy story. |
| Technical execution wording | "works end to end, reliable, clean code" | adds "**on real accounts and data, not mocks**" | Mock mode is now only a reliability fallback. The scored demo path must run on a real Telegram account; the Nov 28 video should show the live path. |
| 2nd place per track | $500 | **$375** | Pool math: 2000 + 4×1250 + 4×375 + 1000 + 500 = $10,000 ✓ |
| Community Partner Award | not present | **up to $500** | Goes to a *community* (1 pt per valid submission naming it, +3 per finalist, +5 per winner; minimum 3 valid submissions). A solo entrant with no community cannot win it alone — recorded, not applicable unless a community is named at registration. |
| Tracks per project | "pick ONE" | **up to 2** if genuinely cross-track | TeleBrief stays Track 01 only — it connects no second-track app, and a forced second track would violate the spirit of the rule. |
| Submission extras | repo + video + description (+ optional .ehpk) | adds **up to 5 API feature requests** | Added to the Nov 28 materials checklist (drafts in README). |
| Track 02 / 04 app lists | included Kalshi, CoinGecko / Gemini, Perplexity, Outlook | trimmed lists | Irrelevant to TeleBrief; noted for completeness. Track 01 unchanged. |

## SDK / toolchain — verified form (docs + official templates, 2026-11-23)

- The glasses run **no code**: the app is a **web app (HTML/CSS/JS/TypeScript, Vite)** in a WebView inside the Even Realities phone app, talking to G2 over Bluetooth via the **Even Hub SDK** (`@evenrealities/even_hub_sdk`, template pins `^0.0.10`). Toolchain: `@evenrealities/evenhub-cli` (`^0.1.12`, `evenhub pack app.json dist` → `.ehpk`), `@evenrealities/evenhub-simulator` (`^0.7.2`, `evenhub-simulator http://localhost:5173`). No glasses needed; the demo video may run in the simulator.
- Display: **576 × 288 per eye, monochrome green, 16 grey levels**; no camera, no speaker; 4-mic array streams **PCM s16le @ 16 kHz mono**; **no built-in STT** — bring your own (the official `asr` template is a stub; suggested providers: Deepgram, AssemblyAI, Whisper, Soniox, self-hosted).
- Verified SDK calls (from the official templates, and type-checked against the installed SDK in `app/`): `waitForEvenAppBridge()`, `bridge.createStartUpPageContainer(new CreateStartUpPageContainer({ containerTotalNum, textObject }))`, `new TextContainerProperty({ xPosition, yPosition, width, height, borderWidth, borderColor, paddingLength, containerID, containerName, content, isEventCapture })`, `bridge.textContainerUpgrade(new TextContainerUpgrade({ containerID, containerName, content }))`, `bridge.onEvenHubEvent(handler)`, `bridge.audioControl(true|false)`, `bridge.shutDownPageContainer(1)`.
- **Event-envelope trap (official templates README):** `CLICK_EVENT` is `0`; protobuf omits zero values, so a tap arrives with **no `eventType`**. Resolve the default inside each envelope check (`sysEvent` / `textEvent` / `listEvent` separately); match DOUBLE_CLICK (3), SCROLL_TOP (1), SCROLL_BOTTOM (2) before the CLICK fallback. Taps/lifecycle on `sysEvent`, scrolls on `textEvent`, PCM on `audioEvent.audioPcm`. Our `app/src/events.ts` implements exactly this.
- **Double-tap convention:** in the official templates, double-tap is the root-level **exit** (`shutDownPageContainer`) that must work from any state. The prep concept used double-tap for "skip" — **deviation adopted**: TeleBrief follows the platform convention (double-tap = exit); skip is a list item / swipe-down. See `docs/glasses-ui-flow.md`.
- Display-write guidance from the `asr` template: debounce glasses writes (~120 ms; the BLE render queue is slow); ~240 characters is a comfortable full-screen text fit — we use 240 as the single-screen budget in `core/drafts.ts`.
- `app.json` schema (from the official `minimal` template): `package_id`, `edition` ("202601"), `name`, `version`, `min_app_version` ("2.0.0"), `min_sdk_version` ("0.0.10"), `entrypoint`, `permissions` (array; the minimal template ships it empty), `supported_languages`. **Not yet verified:** the exact `permissions` entry that whitelists backend network domains — the prep pack states external calls must be whitelisted in `app.json`; the entry format must be confirmed from the docs during Nov 24 wiring (tracked in BLOCKERS.md).

## Still not verifiable from public pages (recorded as unknown)

- Whether skipping Demo Day can forfeit a prize: the page frames the demo as a finalist benefit and anchors payment timing to Demo Day, with no forfeiture sentence. The prep pack's plan stands: ask once in the hackathon chat after registration ("Is the Demo Day demo optional for winners who cannot attend?") and screenshot the answer. Asking requires a DoraHacks account — see BLOCKERS.md.
- Simulator behaviour on this headless Linux VM (it is a desktop-oriented tool): to be tested Nov 24; fallback options in PLAN.md.
