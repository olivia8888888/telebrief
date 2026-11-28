# PLAN — Nov 23–29, 2026 (all times CST)

**Internal submission target: Nov 29, 20:00 CST.**
Official hard deadline: **Nov 30, 03:59 CST** (Nov 29, 23:59 GMT+4) — the
evening of Nov 29 is buffer, not working time.
Prize context: Track 01 ($1,250 / $375) + Best Telegram integration
($1,000); one cash prize per project. Judging Nov 30 – Dec 1.

| Day | Work | Verification standard (done = …) |
|---|---|---|
| **Mon Nov 23** | Rules re-verified against the official page (done — `docs/official-rules-verified-2026-11-23.md`). Core skeleton: triage, state machine, drafts, adapters, mock data, pipeline (done). Backend skeleton + glasses app scaffold against the real SDK (done). **公主's sitting:** DoraHacks register + join + solo team/project entry; GitHub account; @BotFather bot (~2 min). Kickoff 16:00 CST (online). | `npm test` = 13/13 pass; `npm run demo` walks the full loop; app type-checks against the installed SDK (`tsc --noEmit` clean); server smoke test passes on all endpoints. Her accounts exist (confirmed in the batch session). |
| **Tue Nov 24** | Simulator day: install CLI + simulator, run the app in the simulator (headless-VM question answered one way or the other — see BLOCKERS). Wire native list containers for digest/draft/confirm screens. Confirm the `app.json` network-permission format from the docs. Backend live mode: bot adapter (`getMe`, send) with her token in env; Telegram reachability verdict. Account-mode pairing flow built (GramJS), waiting on her one login code. | Simulator shows the digest from mock data and a tap opens a thread (screenshot saved). Bot `getMe` returns OK (if token arrived). Reachability written down as live-first or mock-first. |
| **Wed Nov 25** | Read + write path end to end: live thread fetch (account mode if paired, else bot mode), LLM drafts wired if a key exists (else template drafts, labelled), draft picker on native lists, send via API, sent-confirmation, skip, error states (send failed / empty inbox). | In the simulator: open app → digest → thread → pick draft → confirm → message actually arrives in a real Telegram chat (screenshot + message id recorded). Full loop also passes on mock mode with the network cable "pulled" (live adapter disabled). |
| **Thu Nov 26** | Voice + channels: long-press envelope handling in `events.ts`, `audioControl` capture, PCM → STT endpoint (provider if key exists; otherwise recorded-audio proof + mock transcript), dictated draft → confirm → send. Channel digest on live channels (or mock), save-to-Saved-Messages. | A dictated reply is sent end to end in the simulator, or the STT endpoint is proven against a recorded PCM file with the transcript shown; channel brief renders 3 lines ≤ 64 chars and the save action returns success. |
| **Fri Nov 27** | Hardening + packaging: long-message truncation, 240-char screen budget, empty states, reconnects; UX pass (one fact per screen, generous margins — firmware font differs from the simulator's); `evenhub pack` → `.ehpk`; full scripted run-through via the simulator automation API; **live-account demo pass** (criterion 3: real data, not mocks). | `.ehpk` builds clean. Scripted run-through passes with zero manual fixes. The whole loop runs once on the real account in the simulator. |
| **Sat Nov 28** | Materials day: record the demo video (≤ 3 min, script below) from the simulator on the live path; 6 screenshots; finalize the DoraHacks description (problem / who / how / track — draft in the prep pack §3.2, updated for the new judging weights: launch path + safety story for the 20% business criterion); finalize README (incl. pre-Nov-23 declaration) and the ≤ 5 API feature requests; dry-run the submission form without submitting. | Video file exists and is ≤ 3:00; screenshots ×6 present; description + README final in the repo; dry-run checklist ticked with nothing left blank except the submit button. |
| **Sun Nov 29** | **Submit by 20:00 CST.** Verify the submission is publicly visible on DoraHacks; secret-scan the repo and its full git history (no tokens, no keys); push the final public repo state. Remaining hours to the 03:59 hard deadline are pure contingency for a fix + resubmit. | Submission URL loads publicly; secret scan output clean; repo HEAD matches the submitted build. |

## Demo video script (≤ 3 min, simulator recording, live path)

- 0:00–0:15 — Hook, on-screen text: "47 unread Telegrams. Zero phone pickups." Digest list appears.
- 0:15–0:45 — The moment: hands busy, phone in pocket; swipe the digest; open the top chat.
- 0:45–1:20 — AI drafts: three drafts; one tap on a draft; confirm screen; "Sent." Next chat auto-loads.
- 1:20–1:50 — Voice reply: long-press, dictate, transcript-as-draft, confirm, send.
- 1:50–2:25 — Channel digest: channels condensed to 3 lines each; save a post with one tap.
- 2:25–2:50 — Safety/privacy card: your own backend, your own credentials, nothing stored, nothing sends without the confirm tap. Close: name, Track 01, "built entirely in the Even Hub simulator".

## Screenshots (simulator captures)

1) digest list · 2) thread + drafts · 3) sent confirmation · 4) voice dictation draft · 5) channel brief · 6) inbox-zero state.
