# E2E Acceptance Test Suite

> **Document definition:** This file is the end-to-end test suite used for product acceptance. It covers, item by item, the
> acceptance clauses in [`SPEC-main.md`](./SPEC-main.md) §8–§9 and the sub-specifications that need verification in a real browser.
> Pure-logic invariants (layout engine, store, lesson-pack validation) are covered by Vitest unit/contract tests
> (see [`whiteboard.spec.md`](./whiteboard.spec.md) §12 and [`lesson-pack.spec.md`](./lesson-pack.spec.md) §5), and are not repeated here.
> This suite passing in full (including filed records for manual cases) is the acceptance gate before submitting to Devpost.

## 0. Execution-Method Conventions

Each case is marked with one of three execution methods:

| Method | Meaning |
|---|---|
| **auto-mock** | Playwright automation; `/api/director` returns a scripted sequence of legal tool calls, and the Actor uses the text-only channel. Used for deterministic verification of orchestration, whiteboard, and state behavior. |
| **auto-live** | Playwright-driven + a real `OPENAI_API_KEY`; assertions target only deterministic side effects (whiteboard elements appearing, recipe records written, verdicts rendered), never the model's wording. |
| **manual** | Executed by a human, recording screenshots/screen recordings and conclusions per case, filed under `docs/acceptance-records/`. |

Conventions:

- Mocking is only a testing device and does not violate the "never a replay" constraint — that is a requirement on the product demo, not a constraint on test stubs.
- auto-mock is the CI gate: merging is allowed only when it all passes. auto-live and manual are executed in one concentrated round before the demo and filed.
- All cases use the repository's single learning-rate lesson pack (`ml-optimization`); no additional asset ids may be invented for tests.
- Priority: failing a **P0** means acceptance fails; failing a **P1** requires a written exemption rationale.

---

## A. Empty State and First Entry (SPEC §5.8, §8.5)

| ID | P | Method | Case |
|---|---|---|---|
| A1 | P0 | auto-mock | After clearing localStorage, open the home page: empty-state guidance appears and points to the single preset learning-rate lesson pack; no uncaught console errors. |
| A2 | P0 | auto-mock | Click the guidance from the empty state to enter the course: the whiteboard class appears, and there is explicit loading feedback while the lesson pack loads (assert the loading indicator appears and then disappears). |
| A3 | P1 | manual | Unfamiliar-user test: without reading any instructions, enter the course from the empty state, complete one experiment, see the verdict, and get a next step. File a screen recording of the whole session. |
| A4 | P1 | manual | At least one user with no machine-learning background completes the learning-rate loop, and an observable or recountable "aha" moment occurs during the process. File the screen recording plus the user's spoken account. |

## B. Full Learning-Rate Loop (SPEC §8.2 Fixed Acceptance Path)

The whole path is executed in order as a single scenario; a failure at any step means group B fails.

| ID | P | Method | Case |
|---|---|---|---|
| B1 | P0 | auto-live | The challenge prediction stage goes on the board: the challenge card appears on the active board, and after clicking a wrong prediction option, a student prediction record exists in class state (the prediction area on the card shows the selected option). |
| B2 | P0 | auto-live | Apply `η=1.1`: the bench enters oscillation/divergence, the student's prediction is overturned by the result, and the prediction and the experimental result are both visible on the same challenge card. |
| B3 | P0 | auto-live | Simulate a student dragging η randomly and then closing in by bisection: the Director's subsequent dialogue/board writing references the correct strategy cue (assert that reversal/interval semantic events appear in the Director's input summary, rather than a raw pointer stream — assertable via dev logs). |
| B4 | P0 | auto-live | Type "small learning rates are always safe" via keyboard: this assertion is recorded as a prediction after the Director confirms it. |
| B5 | P0 | auto-live | **The canyon preset appears only after B4**: assert that the `bench_preset` execution timestamp for the canyon preset is later than the B4 prediction record timestamp; and that no canyon preset application record exists anywhere in the session history before B4. |
| B6 | P0 | auto-live | After the canyon counterexample runs, the challenge goes on the board and is judged automatically by a predicate, the verdict is shown on the same card as the prediction, and the verdict passes through no model (assertable: the verdict completes without the Director being called). |
| B7 | P0 | manual | Experiential acceptance of the three-role handoff: complete B1–B6 on the voice main path; while the Director is thinking the Actor provides natural filler with no new facts; conclusions are delivered verbatim by the Actor. File the screen recording. |

## C. The Three-Part Challenge and Deterministic Diagnosis (SPEC §5.6, lesson-pack §3.1)

| ID | P | Method | Case |
|---|---|---|---|
| C1 | P0 | auto-mock | The challenge card renders all three parts: the prediction option area, the task description, and the reserved verdict area all exist simultaneously; the verdict area is in a placeholder state before the verdict. |
| C2 | P0 | auto-mock | Click a wrong prediction option: no LLM call occurs (assert `/api/director` was not requested), and class state records the `misconceptionId` carried by that option. |
| C3 | P0 | auto-mock | Complete the task on the target bench so that the predicate is satisfied: the card's verdict area shows the pass result and `verdict.description`; making the predicate unsatisfied shows a fail. Neither result grows the card (the card's `getBoundingClientRect` height is unchanged before and after the verdict). |
| C4 | P0 | auto-mock | After the verdict is written, the positions of the card and all elements after it are unchanged (a visible e2e-level assertion of the append-only iron law). |

## D. Misconception → Directed Counterexample → Experiment Recipe (SPEC §5.7, §8.3)

| ID | P | Method | Case |
|---|---|---|---|
| D1 | P0 | auto-mock | The Director (scripted) diagnoses a misconception and issues a `bench_preset` directed counterexample: on successful execution a new record is added to the recipe drawer, containing `misconceptionId`, `benchId`, the actual `presetId`, the rationale, and an in-class sequence number, and it is consistent with the bench's current declared state. |
| D2 | P0 | auto-mock | The script issues illegal commands (unknown presetId, out-of-range patch, unauthorized Actor tool): all execute as no-ops, errors are logged, **no** recipe record is produced, and the whiteboard is unchanged. |
| D3 | P0 | auto-mock | Open/close the recipe drawer: the positions and sizes of all whiteboard elements are exactly identical when compared before and after via `getBoundingClientRect`. |
| D4 | P0 | auto-mock | Refresh the page after generating at least one recipe record: the record is restored and is still consistent with the rebuilt Bench declared state (the last declared preset/params). |
| D5 | P1 | auto-live | A real Director triggers at least one directed counterexample: the recipe record is consistent with the Director's actual decision (the `misconceptionId` belongs to the lesson pack's misconception menu, and the preset belongs to that misconception's `counter` or to a Director patch). |

## E. Visible Whiteboard Behavior (whiteboard §5–§9, the e2e-visible layer)

| ID | P | Method | Case |
|---|---|---|---|
| E1 | P0 | auto-mock | Repeated `board_add` until a column switch and a board break have each occurred once: the left column fills first, overflows into the right column, and right-column overflow creates a new board; the coordinates of already placed elements never change throughout. |
| E2 | P0 | auto-mock | After `board_break`, new elements land at the top of the new board's left column; old boards can be revisited via the thumbnail strip, and after revisiting a historical board, appended new elements still land on the newest board (the active board is unaffected by browsing). |
| E3 | P0 | auto-mock | `expand` a bench into the stage overlay: the running animation does not reset (transient state preserved, assertable via ball-position continuity); the original slot remains reserved; after `collapse` it returns to its original position. Expanding a second element automatically collapses the first. |
| E4 | P1 | auto-mock | Highlight: `board_highlight` renders a highlight ring when pointing at an element on the active board; it is discarded with a log entry when pointing at an element on a historical board; a new highlight replaces the old one. |
| E5 | P1 | auto-mock | `erase` withdraws a just-added element: the tail element disappears with no hole left behind; erase on a non-tail element is a no-op. |
| E6 | P1 | auto-mock | Formula cards render with KaTeX; when a render failure is artificially induced, they degrade to a plain-text fallback card (honest degradation, lesson-pack §3.5). |

## F. Persistence and Refresh Restore (whiteboard §10, SPEC §8.3)

| ID | P | Method | Case |
|---|---|---|---|
| F1 | P0 | auto-mock | Refresh the page mid-class (with multiple boards, a preset applied to a bench, one recipe record, and one highlight): whiteboard elements, boards, the active board index, and recipe records are restored exactly; the bench is rebuilt from the last declared parameters and can continue to be operated. |
| F2 | P1 | auto-mock | After a refresh, continue appending elements and executing commands: behavior is identical to before the refresh (the class continues after the snapshot round-trip, rather than being a read-only restore). |

## G. Degradation and Channel Consistency (roles §6, SPEC §9 checklist)

| ID | P | Method | Case |
|---|---|---|---|
| G1 | P0 | auto-live | Deliberately disable Realtime (intercept `/api/rt-secret` to return a failure): the product switches to the gpt-5.6 text-only path, shows an honest degradation notice, and completes the group B main path reusing the **same** board, bench, and conversation state. |
| G2 | P0 | manual | Environment with no microphone permission: complete the entire main path with keyboard input only, confirming the same class state is reused (compare against G1's state continuity). File the screen recording. |
| G3 | P1 | auto-mock | Switch from voice to keyboard input mid-class: the board, bench, and conversation context show no reset and no fork. |
| G4 | P0 | auto-mock | `/api/director` returns 5xx or times out: an honest fallback card is shown, the class can continue operating the bench, with no crash and no blank screen. |

## H. Demo Mode (demo-opening.md)

| ID | P | Method | Case |
|---|---|---|---|
| H1 | P0 | auto-live | Open `/?demo`: the Actor's first sentence is verbatim equal to the specified opening line; then `quadratic-optimizer` appears on the whiteboard with the `round-bowl` preset applied, and both actions are issued as the Director's first-round tool calls, validated and executed by the Stage Manager (may be pre-cached). |
| H2 | P1 | auto-live | The student says "start from the beginning" in demo mode: the demo shortcut stops, and after replying "Sure, let's start from the beginning." the opening proceeds normally from the lesson pack's first beat, with no further mention of the hackathon. |
| H3 | P0 | auto-mock | Demo mode does not widen the Actor's tool permissions: `board_add`/`bench_preset` issued over the Actor channel are rejected as no-ops and errors are logged. |

## I. Stability and Pre-Demo Checks (SPEC §8.4, §9)

| ID | P | Method | Case |
|---|---|---|---|
| I1 | P0 | auto-live | Using the demo project key, request `/v1/responses` and `/v1/realtime/client_secrets` separately; both return 200. Retain the response records. |
| I2 | P0 | manual | In a clean environment, clone and start per the README, timing ≤ 5 minutes to reach the runnable demo main path. Retain the startup-time record. |
| I3 | P0 | auto-live | Run a class continuously for 15 minutes (scripted periodic interaction): no unhandled exceptions, no uncaught promise rejections, and the Realtime connection holds or degrades per the specification. |
| I4 | P1 | manual | One screenshot each of the empty, loading, and error states, filed in the acceptance records (the manual confirmation corresponding to A1/A2/G4). |

---

## Pass Criteria

1. All **P0 auto-mock** cases pass in CI.
2. All **P0 auto-live** cases pass in a single round executed within 24 hours before the demo.
3. All **manual** cases have screenshots/recordings and conclusions filed under `docs/acceptance-records/`; among them, failing A4 (the "aha" moment) means the core experience fails acceptance, and it must not be exempted.
4. P1 failures must have the exemption rationale and impact assessment written into the acceptance records.
