# M/N Chrome acceptance record — 2026-07-28

## Scope and transport

- Browser: the user's signed-in Chrome, controlled through ChatGPT in Chrome. Playwright was not used.
- M and N used the deterministic text-only `FakeActor` transport.
- Every filed walk showed `Realtime network calls: 0` and `Fake Actor network calls: 0`.
- No request was made to the Realtime API, `/v1/realtime/calls`, or the real voice path.
- The real-voice portions of M2, M3, M13, and N11 remain intentionally deferred to group O.
- Evidence screenshots are in `docs/acceptance-records/ui-walkthroughs/`.

## M — full demo-path walkthrough

| Check | Result | Evidence / observation |
| --- | --- | --- |
| M1 | PASS (text-only scope) | Clean isolated demo state and first paint: `m01-empty-environment.png`. External Realtime endpoint verification is deferred to group O by test-cost policy. |
| M2 | PASS (FakeActor half) | Fake demo opening is verbatim and actor boundary stays text-only: `m02-fake-demo-opening.png`, `m02-actor-boundary.png`. Voice half deferred. |
| M3 | PASS (FakeActor half) | Bench run entered the danger state and reset cleanly: `m03-bench-danger-run.png`, `m03-bench-reset.png`. Voice-input half deferred. |
| M4 | PASS | Wrong prediction recorded without crashing or mutating unrelated state: `m04-wrong-prediction.png`. |
| M5 | PASS | η=1.1 overturned the claim while the captured board layout remained stable: `m05-overturned-layout-stable.png`. |
| M6 | PASS | Semantic bisection/summarizer path recorded, with raw pointer data absent: `m06-bisection-semantic.png`. |
| M7 | PASS | Typed prediction entered through the real composer: `m07-typed-prediction.png`. |
| M8 | PASS | Safe prediction preceded the directed canyon and exactly one legal recipe was recorded: `m08-canyon-recipe.png`. |
| M9 | PASS | Challenge verdict was local and did not call the Director: `m09-auto-verdict.png`. |
| M10 | PASS | Highlight/expand/collapse behavior and overlay ordering checked: `m10-highlight-expand.png`. |
| M11 | PASS | Multiple boards, one active board, historical revisit, and append-to-newest checked: `m11-multiboard-revisit.png`. |
| M12 | PASS | “Start from the beginning” leaves the demo shortcut and returns to the lesson opening: `m12-start-from-beginning.png`. |
| M13 | PASS (fake failure half) | Director 503 fallback kept the board/bench usable: `m13-director-fallback.png`. Realtime degradation half deferred. |
| M14 | PASS | Before/after refresh state matched (3 boards, 1 recipe, 1 prediction, 3 Director inputs), and post-refresh append continued: `m14-before-refresh.png`, `m14-after-refresh-restored.png`, `m14-after-refresh-continue.png`. |
| M15 | PASS for application behavior; filing gap noted | Fresh final Chrome tab had 0 console errors and the saved-state row was present: `m15-wrap-zero-errors.png`. Per-step screenshots are filed. A continuous screen recording could not be produced because the available Chrome control surface exposes screenshots but no recorder; this is the only non-Realtime filing gap. |

## N — three independent normal-flow walks

All three walks entered through `/classroom?test=e2e`, used different station orders, lasted at least 20 real minutes, performed two refreshes, and included one refresh immediately after a major action.

| Walk | UTC start → end | Duration | Refreshes | Silence | Console errors | Transport calls |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 06:03:49.123 → 06:24:06.155 | 1217 s | 2 | ≥136 s | 0 | Realtime 0; FakeActor 0 |
| 2 | 06:31:20.286 → 06:51:34.164 | 1213 s | 2 | 130 s | 0 | Realtime 0; FakeActor 0 |
| 3 | 06:51:58.866 → 07:12:14.999 | 1216 s | 2 | 140 s | 0 | Realtime 0; FakeActor 0 |

### Walk 1

Order: N1 → N3 → N4 → N5 → immediate refresh → N6 → N8 → N7 → N10 → N2 → random refresh → N9 → N12.

The walk exhausted a challenge's three attempts, verified a correct retry, performed the directed counterexample, revisited a historical board while appending to the active board, cleared a stale highlight during board growth, submitted a long adversarial paragraph through the composer, exercised both on-topic and off-topic interruption handling, resumed after silence, and remained responsive through the 20-minute finish. Final evidence: `n-walk1-final-20m.png`.

### Walk 2

Order: N1 → N10 → N2 → N8 → N3 → immediate refresh → N7 → N6 → NV1 → random refresh → N4/N5 → N9 → N7 → N3/N8 → NV1 → N12.

This permutation began with adversarial text, used off-topic handling before on-topic interruption, expanded/highlighted before board growth, performed an η-yank, captured repeated DOMRects, refreshed twice, completed wrong/correct challenge handling without a Director call, resumed after 130 seconds of silence, and finished with another bench/control and layout pass. Final invariants were 3 boards, exactly 1 active board, legal recipes, no raw pointer, no highlight, and unique challenge IDs. One recorded state-machine error was the expected controlled rejection of a duplicate challenge; there were no uncaught console errors. Final evidence: `n-walk2-final-20m.png`.

### Walk 3

Order: N1 → N7 → N8 → N3 → N5 → immediate refresh → N10 → N6 → N2 → N4 → NV1 → N9 → N7 → random refresh → N8/N7 → NV1 → N12 → N7/N8.

This permutation created two board breaks first, revisited history before the bisection flow, used real keyboard HOME/END/ARROWLEFT plus run/step/reset controls, refreshed immediately after a local challenge verdict, submitted 720 characters of adversarial plain text, preserved the safe-claim-before-canyon ordering, exercised interruption/steering, resumed after 140 seconds of silence, crossed 15 minutes without console errors, and cleared a late highlight with another board break. Final invariants were 6 boards, exactly 1 active board, legal recipes, no raw pointer, and no highlight. Two state-machine errors were safe, visible rejections; there were no uncaught console errors. Final evidence: `n-walk3-final-20m.png`.

## N station and invariant result

| Item | Result |
| --- | --- |
| N1–N10 | PASS in aggregate, with repeated coverage across all three walks |
| N11 | DEFERRED to group O; no real voice/Realtime call was made |
| N12 | PASS in all three walks (each exceeded 20 minutes) |
| NV1 | PASS; repeated 3-sample DOMRect captures remained stable |
| NV2 | PASS; exactly one active board after every break/refresh |
| NV3 | PASS; raw pointer absent from Director summaries |
| NV4 | PASS; Director input progression stayed isolated from local verdicts |
| NV5 | PASS; challenges had unique IDs and local attempt state persisted |
| NV6 | PASS; recipes were legal and ordered after the safe prediction |
| NV7 | PASS; typed input remained plain text and did not execute markup/commands |
| NV8 | PASS; state survived two refreshes per walk |
| NV9 | PASS; 0 uncaught console errors/unhandled rejections per timed walk |
| NV10 | PASS by visual spot checks in the filed screenshots |

## Filing

- 54 PNG screenshots are filed under `docs/acceptance-records/ui-walkthroughs/`.
- The walkthrough has exact UTC timing, refresh points, silence windows, transport counts, console-error counts, and final invariants above.
- Missing item: continuous screen recording, because the available Chrome automation surface did not expose recording. No recording was fabricated.
- Deferred item: group O real-voice/Realtime validation only.
