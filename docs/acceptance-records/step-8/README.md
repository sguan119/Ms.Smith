# Step 8 final non-Realtime acceptance — 2026-07-28

## Scope and safety

- Formal browser: the user's Chrome, controlled through ChatGPT in Chrome DOM-CUA. Playwright was not used.
- Actor: `FakeActorSession` for every new Step 8 browser run.
- Director: one development-only combination route, `/classroom?test=e2e&director=live`, kept the Actor fake while exercising the real `/api/director` Responses path.
- Realtime: **0 calls**. The microphone control was never used; no `/api/rt-secret`, client secret, WebRTC, audio, or `/v1/realtime/calls` request was initiated.
- The previously completed one-time permission checks returned HTTP 200 for both `/v1/responses` and `/v1/realtime/client_secrets`; they were not repeated.

## New Chrome evidence

| Artifact | Result |
| --- | --- |
| `01-first-use-simulated-fake-actor.png` | Fresh first-use simulation: home → explicit loading → normal classroom → prediction → experiment → local verdict → deterministic next step. Console errors: 0. This verifies the observable/product half of A3 without pretending to be an unfamiliar human. |
| `02-live-director-fake-actor-fixed-path.png` | Real Director accepted semantic summaries, confirmed the safe-rate assertion, and selected a legal `tiny-but-slow` counterexample after that prediction. Fake Actor network calls: 0. |
| `03-final-zero-realtime-state.png` | Final clean state: three predictions, one legal recipe, `Canyon after safe prediction: yes`, raw pointer absent, one active board, and the canyon verdict recorded locally with `directorCalls=0`. Console errors: 0. |
| `../fallback-g1-g2/g1-rt-secret-zero-network.png` | G1 simulated `/api/rt-secret` 503 with no request, showed the honest text-Director notice, preserved board/bench/conversation, and completed the fixed path. Realtime 0; FakeActor 0; console errors 0. |
| `../fallback-g1-g2/g2-microphone-denied-keyboard.png` | G2 simulated microphone permission denial with no media request, preserved the same class state, completed the keyboard path through verdict, and accepted a next-step message. Realtime 0; FakeActor 0; console errors 0. |

The live round exposed one P0 orchestration defect: the model sometimes returned the directed `bench_preset` without the required `ch-canyon-wall` tool call. The Director prompt now makes the pairing explicit, and the server-side response contract deterministically completes that legal tool sequence when needed. Unit tests cover insertion and duplicate prevention. Per the cost-control instruction, no extra external model call was made after that repair; the completed browser state used the local deterministic challenge path.

## E2E matrix

| Group | Result | Evidence / disposition |
| --- | --- | --- |
| A1–A2 | PASS | Existing K–L baselines plus the new Chrome first-entry walk. The entry now preserves `?test=e2e`, enabling a genuine empty-state transition without Realtime. |
| A3 | HUMAN REQUIRED (P1) | The agent-verifiable journey passes, but unfamiliarity cannot be self-certified. Use `human-validation-protocol.md`; impact: medium, because ease-of-use remains a human judgment. |
| A4 | BLOCKED — NOT EXEMPTIBLE | No participant with no ML background supplied a recording or spoken account. This remains the only non-Realtime core-experience acceptance blocker. |
| B1–B6 | PASS (non-voice) | Real Director + FakeActor for B1–B5 and counterexample choice/order; deterministic response contract plus Chrome local verdict for B6. |
| B7 | DEFERRED TO GROUP O | Requires the experiential real-voice three-role handoff. |
| C1–C4 | PASS | Existing Chrome M/N evidence and deterministic challenge tests. |
| D1–D5 | PASS | The real Director selected a legal misconception/preset pair; recipe ordering and persistence are covered in Chrome and tests. |
| E1–E6 | PASS | Existing Chrome board/expand/highlight evidence and automated contracts. |
| F1–F2 | PASS | Exact refresh restore plus post-refresh continuation already filed. |
| G1 | PASS | Formal Chrome zero-network failure injection models `/api/rt-secret` HTTP 503 before any Actor transport is created. The honest text-Director notice is visible, `Channel continuity: preserved`, and the same class completes B1–B6. |
| G2 | PASS | Formal Chrome microphone-permission denial keeps the keyboard composer active and the same board/bench/conversation state; the fixed path reaches its local verdict and accepts a next-step message. |
| G3–G4 | PASS | Shared fake channel state and Director 503 continuation already filed. |
| H1–H3 | PASS (non-voice) | Verbatim demo opening, shortcut exit, first validated actions, and Actor boundary already filed. |
| I1 | PASS, NOT REPEATED | Prior retained run returned 200 from both required endpoints; this pass made no additional permission probe. |
| I2 | PASS | Isolated local clone, `npm ci`, development start, and HTTP 200 readiness completed in 86.5 seconds. |
| I3 | PASS (non-voice) | Three independent Chrome walks lasted 20:17, 20:13, and 20:16 with two refreshes each and zero console errors. |
| I4 | PASS | Empty, loading, and degradation screenshots are in `ui-states-accessibility/`. |
| UI A–N | PASS under priority rules | UA–UL5 pass; UL6 is correctly closed as P2 record-only. M/N pass with voice checkpoints deferred to O. |
| UI O | DEFERRED | The only real Realtime/API voice round; intentionally not run in this task. |

## I2 clean-start record

The timing record is filled from an isolated local clone after this Step 8 commit. It does not copy `node_modules`, `.next`, `.env.local`, or other working-directory state.

```text
clone source: local git repository, no hard links
npm install: npm ci
server command: npm run dev
readiness target: HTTP 200 from /?demo&test=e2e
elapsed: 86.5 seconds
result: PASS (≤ 5 minutes)
```

The fake-Actor query was used only to verify runnable UI without transmitting a secret or creating Realtime usage. A real key remains required for the submitted Director/voice product as documented in README.

## Automated gates

```text
npm test
  23 files passed
  127/127 tests passed

npx tsc --noEmit
  PASS

npm run build
  PASS
  8/8 static pages generated
```

## Delivery artifacts

- Root `README.md`: positioning, animated demo GIF, three-step Quickstart, required product sections, usage/fallback, limitations, and license.
- `public/demo.gif`: six-frame animated product walkthrough, 960×477 per frame.
- `docs/submission/devpost-copy.md`: ready-to-paste project copy.
- `docs/submission/video-storyboard.md`: 1:58 shot/narration plan.
- `docs/submission/readiness.md`: hard-gate status without claiming external submissions.
- Existing 39.034-second H.264 causal rough cut and action ledger.

## Remaining actions

1. Run and file A3/A4 with a real unfamiliar participant; A4 cannot be waived.
2. Run group O once, last, with real Realtime voice. G1/G2 are already closed
   without paid Realtime; O contains only the real-voice experience checks.
3. Produce and publish the final ≤2:00 video using the filed storyboard and group O voice shot.
4. Entrant attests eligibility, creates/pushes the judge-accessible repository, completes the registration form, and submits Devpost.

No Devpost page, registration form, repository, or external message was created by this pass.
