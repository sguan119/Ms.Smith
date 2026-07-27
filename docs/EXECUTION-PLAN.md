# EXECUTION PLAN — Concept Lab / Prove Me Wrong

> **Document definition:** This file specifies the development steps from the current state to the Devpost submission, the gate for each step, and the degradation contingencies.
> "What is to be built and how it is accepted" is governed solely by [`SPEC-main.md`](./SPEC-main.md) and its sub-specifications;
> this file does not restate specification content, it only arranges execution order.
>
> Deadline: **2026-07-30 23:45 EDT** ([`education-track-winning-standard.md`](./education-track-winning-standard.md)).

---

## 0. Current-State Inventory (Plan Input, Not a To-Do List)

| Asset | Status |
|---|---|
| All specifications (SPEC-main, whiteboard, lesson-pack, roles, demo-opening, e2e-acceptance) | ✅ Frozen |
| Lesson pack `ml-optimization-canyon` (6 beats, 9 presets, 8 misconceptions, 4 challenges, 4 figures) + validation tests | ✅ Written; pending migration into `content/lessons/` and wiring into the registry |
| Technical validation (Director `/v1/responses`, Realtime GA WebRTC, latency baselines 1.0s/4.2s, architecture settled) | ✅ `spike/FINDINGS.md`, an architectural input |
| Old whiteboard demo | 🗄 Archived under `archived/`, for reference only; code is not reused |
| **Product code (app/, lib/, tests/)** | ❌ **Not started** |
| README, demo video, Devpost page, registration form | ❌ Not started |

---

## 1. Overall Strategy

1. **Text path first.** The Stage Manager + Director text-only loop is the product skeleton, and it is also the
   fallback required by roles.md §6; make it the main path first and get the fixed acceptance path passing, then layer on Realtime voice. Voice failure must not block delivery.
2. **Pure logic before UI polish.** The layout engine, store, summarizer, predicates, and lesson-pack validation are all pure functions,
   so Vitest comes first (the judging criteria explicitly look at tests); visual polish is concentrated in Step 7.
3. **Every step has a hard gate.** Do not proceed to the next step until the gate passes; when behind schedule, cut scope per the degradation order in §4 rather than compressing tests.
4. **Run a key-permission check at the end of every step** (both `/v1/responses` and `/v1/realtime/client_secrets`
   return 200), so the 401 risk surfaces early (SPEC §2).

---

## 2. Execution Steps

### Step 1 — Scaffolding and Feed

1.1 Initialize Next.js (App Router) + TypeScript; install `zustand`, `zod`, `katex`, `vitest`;
    build the directory skeleton per SPEC §4: `app/`, `lib/{board,figures,benches,director,actor,summarizer}/`,
    `content/lessons/`, `tests/`. `.env.local` requires only the single variable `OPENAI_API_KEY`.

1.2 `scripts/check-key.mjs`: send one real request each to `/v1/responses` (a minimal gpt-5.6 request) and
    `POST /v1/realtime/client_secrets`, asserting 200;
    port the spike's 401/429/5xx retry logic. Add `npm run check-key`.

1.3 Lesson-pack feed:
    - move `lesson pack/ml-optimization.lesson-pack.json` into `content/lessons/`;
    - `lib/lesson/types.ts`: write the `LessonPack/Brief/Beat/
      AssetLibrary/FigureRef/BenchRef/Misconception` types and Zod schemas per lesson-pack spec §1–§3;
    - `lib/lesson/load.ts`: the loading + parsing entry point.

1.4 `tests/lesson-pack.validation.test.ts`: rework the existing tests under `lesson pack/` into
    a Vitest suite covering the nine checks in lesson-pack §5 (id uniqueness, closed references, exactly one
    `null` among challenge options, KaTeX renderable, no SVG, etc.). The Figure/Bench component registry and the predicate table are stubbed in this step,
    with the stubs removed and the suite rerun after Step 3 is complete.

**Gate: `npm run dev` shows an empty page; `npm run check-key` returns 200 from both endpoints; the lesson-pack validation tests are green.**

### Step 2 — Whiteboard Core

2.1 `lib/board/types.ts`: the discriminated union of the six element types, `Box/Placement/BoardState`,
    the highlight `{elementId, part?}`, and the append-log structure.

2.2 `lib/board/layout.ts`: the pure function `pack(boxes, boardHeight, elementGap): Placement[]`,
    newspaper flow (left column → right column → new board); exactly two board-break triggers (right-column overflow, `board_break`);
    DOM-independent, with text heights passed in as input. All size constants are taken from Appendix A.1 (a virtual coordinate system,
    with the whole board CSS-scaled proportionally to fit the viewport, guaranteeing that layout is viewport-independent and that a refresh restores it exactly).

2.3 `lib/board/store.ts` (Zustand + reducer): actions map one-to-one onto the semantic commands —
    `board_add` (accepts only an id, resolved through the lesson pack; a wrong id is a no-op + log), `board_highlight`/
    `board_clear_highlight` (R6: active board only), `board_break`, `erase` (an append-log pop,
    tail only); plus active-board semantics and thumbnail navigation state.

2.4 `tests/board/`: the minimum test set 1–8 from whiteboard §12 —
    - a **pack monotonicity** property test on random command sequences (`pack(first n)` is a prefix of `pack(first n+1)`);
    - no-overlap/no-overflow on random sizes;
    - left/right column read order = arrival order;
    - only two board-break triggers; sequential columns with no backfill;
    - erase tail-only, with no clear command;
    - cross-board highlights discarded + logged;
    - snapshot serialize → reload → declarative state consistent.

2.5 Render layer `app/(classroom)/` + `lib/board/render/`:
    - the six element components; text cards have their height measured once before placement and then frozen (offscreen measurement, with the result fed into `pack` as input);
    - `formula` uses KaTeX, degrading to a plain-text card on render failure;
    - the three-part `challenge` card layout: prediction option area + task description + a **reserved verdict area** (the verdict only fills
      the reserved area, leaving card height unchanged);
    - board slide-transition animation + thumbnail-strip review (reviewing does not change the active board).

2.6 `app/dev/board/page.tsx`: the scripted command replay page — a fixed command sequence covering all 6 element types, column switches, board breaks,
    erase, highlight, and expand is fed into the real store + engine, so the same set of invariants the tests assert can be verified by eye.

**Gate: `tests/board` is all green; the replay page runs the full script with already placed elements never moving.**

### Step 3 — Bench, Figures, and Summarizer (No Dependency on Step 2; Can Run in Parallel)

3.1 `lib/benches/contract.ts`: the `Bench` contract (`getState/setState/subscribe/predicates`),
    the `BenchEvent` type, and the component registry; `lib/sim/quadratic.ts`: the shared quadratic loss-surface math
    (all update formulas and numeric constants taken from Appendix A.2), shared by Figure and Bench.

3.2 `lib/benches/quadratic-optimizer/`:
    - state `{terrain, eta, ball, running, ...}`, with terrain exposing curvature/condition-number parameters
      (the flagship canyon counterexample depends on it, SPEC §2 item 1); Zod schemas validate `initialState` and patches;
    - Canvas rendering: contours + ball + trajectory trail, with rAF-driven transient simulation (which does not enter the store);
    - student interaction: drag the η slider, run/reset; events report `drag-eta/run/reset`;
    - apply the lesson pack's 9 presets (`round-bowl`…`rotated-diag-failure`) one by one and visually confirm that the teaching effect described by
      `purpose` holds.

3.3 The predicate table (frozen parameters, receiving state only): covers the predicates referenced by the lesson pack's 4 challenges —
    `converged-near-critical` (ch-find-max-eta), `converged-within` (ch-canyon-wall,
    ch-fix-the-canyon), `oscillating` (ch-incident-repro) — plus the spec-required
    `diverged` and `zigzag`; all thresholds are taken from Appendix A.3. `tests/benches/predicates.test.ts`:
    assert the truth table for each predicate using constructed states (converged/on-the-line/diverged/oscillating/zigzag).

3.4 `lib/summarizer/optimizer.ts`: pure rules — debouncing, interval merging, reversal counting, dwell detection,
    with all thresholds taken from Appendix A.4; outputs semantic events (e.g. "η was tried from 0.5 up to 1.1, with seven reversals near 1.0").
    `tests/summarizer.test.ts`: synthesize pointer streams (random dragging, bisection, dwell) and assert the output events.

3.5 `lib/figures/`: the four components `fig-eigen-direction`, `fig-multiplier-regime`, `fig-condition-number`,
    and `fig-preconditioning-geometry` (React Canvas/DOM, **no SVG**);
    pure `props → render`; a stable part id for every teaching part; props-driven highlighting; props pass Zod.

3.6 expand/collapse: the stage overlay (React portal, with the component instance not remounted and transient state not lost);
    the original slot stays reserved; only one element expanded at a time; the `expandable` component property.

3.7 Remove the registry stubs from Step 1.4, and rerun the nine lesson-pack validation checks against the real component registry, keeping them green.

**Gate: manually complete "drag η → run → diverge → switch preset" on the dev page; the summarizer prints correct semantic events to the console;
`tests/benches` and `tests/summarizer` are all green.**

### Step 4 — Stage Manager + Director (Text-Only End to End)

4.1 `app/api/director/route.ts`: stateless forwarding to `/v1/responses` (gpt-5.6); the request body contains only
    structured class state (current beat, board JSON, bench snapshot, semantic events, conversation tail);
    the response contains the beat id (for trace), the tool-call sequence, and the conclusions to be delivered verbatim.
    **Tool loop**: when the Director mid-round calls a tool that needs a result, such as `bench_read`, the SM executes it in the browser
    and then returns the tool output to `/v1/responses` to continue the same round (multiple round trips are still stateless, with all state in the request body);
    the bench snapshot is always taken fresh at trigger time, eliminating stale state (leftover spike requirement #4).

4.2 `lib/director/`:
    - `prompts.ts`: lesson-plan advancement + misconception-menu diagnosis (selectable only from the lesson pack's 8) + the two leftover spike
      corrections — **"a student prediction must exist before a counterexample is revealed" is written into the prompt**, and **conclusions are delivered verbatim with no softening**;
      garden-path setup and timing; returning to the beat `goal` after off-script recovery;
    - `tools.ts`: Zod schemas for every whiteboard command (`board_add/bench_preset/bench_set_state/
      board_break/erase/board_highlight/board_clear_highlight/bench_read/expand/collapse`),
      with **no coordinates, no inline content, references only**;
    - `triggers.ts`: deterministic trigger rules, implementing T1–T6 and the suppression rules from Appendix A.5 item by item;
      the context-trimming format is likewise in A.5.

4.3 `lib/sm/` (the Stage Manager, roles.md §4's eight steps):
    - event buffering and trigger decision → context assembly → call the Director;
    - validate the beat id, tool names, reference ids, and preset/patch ranges; illegal calls become no-ops + an error log;
    - execute in the returned order; inject the conclusion after execution;
    - prediction recording: challenge clicks are written directly; spoken/typed assertions are written after Director confirmation;
    - challenge verdicts: evaluate the lesson-pack-specified predicate against the target bench state, pure code with zero model;
    - shared class context: voice/keyboard/fallback use the same state, with no fork.

4.4 Experiment recipe: after `bench_preset`/`bench_set_state` passes validation and executes successfully, the SM appends the record
    `{misconceptionId, benchId, presetId|patch, rationale, sequence number}`; a no-op produces no record;
    rendered by the read-only drawer in the class shell (plain text + structured fields, outside the whiteboard, consuming no board space).

4.5 Persistence: the declarative store (boards, elements, bench declared parameters, active board index, recipe records) is throttle-
    snapshotted to localStorage; a refresh restores it, with the bench rebuilt from the last declared preset/params.

4.6 Text-channel UI: the conversation area inside the class shell (keyboard input, with the Director's streaming reply serving as the caption area),
    i.e. the degraded form from roles.md §6, used as the main channel in this step.

4.7 `tests/roles-invariants.test.ts`: contract tests for the eight invariants in roles.md §7 (using a scripted
    Director stub) — diagnosis ownership, prediction first (a counterexample preset is rejected when no prediction exists), conclusion fidelity (verbatim),
    illegal tools as no-ops, event denoising (no raw pointer stream in the context), call order, single state,
    and Actor over-privilege tool calls rejected.

**Gate: the keyboard text-only path + a real Director completes the seven-step fixed acceptance path in SPEC §8.2 — the challenge prediction goes on the board
→ η=1.1 overturns it → random dragging/bisection is summarized into a strategy cue → type "small learning rates are always safe" → the canyon preset appears only afterwards
→ the challenge is judged automatically; and the recipe drawer shows a record consistent with the decision.**

### Step 5 — Actor Voice

5.1 `app/api/rt-secret/route.ts`: exchange for a temporary token via `POST /v1/realtime/client_secrets`, stateless.

5.2 `lib/actor/session.ts`: WebRTC GA wiring (token → `POST /v1/realtime/calls` SDP exchange);
    port directly the three fixes already made in the spike — SDP retry not reusing a one-time token, the tool-call vs active-response
    race, and transcription-equivalence handling; `session.update` in GA form + server_vad (automatic barge-in).

5.3 Session assembly: one-time injection of the lesson pack's `brief` at class start; Director conclusions injected verbatim via
    `conversation.item.create`; keyboard text injected into the **same** Realtime session;
    bidirectional transcription (student voice + Actor voice) flowing into the caption area, with captions always on.

5.4 Actor tools: register only the five `board_highlight/board_clear_highlight/bench_read/expand/collapse`;
    on the SM side, force a no-op + error log for any other command issued over the Actor channel (corresponding to e2e H3).

5.5 Filler and degradation: while the Director is in flight, the Actor fills naturally without manufacturing new facts (the prompt covers the ≈4.2s−1.0s≈3s window);
    on Realtime connection failure/interruption → seamlessly switch back to the Step 4 text channel, with board/bench/conversation state continuous;
    add `echoCancellation` to `getUserMedia` to prevent self-interruption.

**Gate: the voice main path completes the same fixed acceptance path; deliberately cutting Realtime midway transitions to the text path and continues without losing state.**

### Step 6 — Product Completeness and Demo Mode

6.1 The three states: the empty-state guidance card (pointing at the single lesson pack, A1/A2); loading feedback for the lesson pack and the connection;
    `/api/director` 5xx/timeout → an honest fallback card with the class still able to continue (G4).

6.2 `/?demo` (demo-opening.md): the Actor's first sentence is the verbatim opening line; the first-round Director tool calls
    `board_add('quadratic-optimizer')` + `bench_preset('quadratic-optimizer','round-bowl')`
    may be pre-cached, yet are still executed through SM validation; when the student says "start from the beginning" → stop the shortcut, answer "Sure, let's start from the beginning.",
    return to `beat-round-bowl` for a normal opening, and stop mentioning the hackathon.

6.3 Playwright integration + the auto-mock test stub: `/api/director` returns a scripted sequence of legal tool calls, with the
    Actor using the text-only channel (the e2e-acceptance §0 convention). Set up CI (GitHub Actions: the full Vitest suite +
    Playwright auto-mock P0) — the e2e acceptance suite stipulates that auto-mock is the merge gate and cannot be run only locally.

6.4 Implement every **P0 auto-mock** case: A1–A2 (empty state into class), C1–C4 (the three-part challenge, zero-LLM
    clicking, verdict not growing the card, append-only), D1–D4 (recipe generation/illegal no-op/drawer not moving the board/refresh restore),
    E1–E3 (column and board switches, board_break + review, expand state continuity), F1 (exact restore on a mid-class refresh),
    G4 (Director failure degradation), H3 (demo mode not widening permissions); P1 (E4/E5/E6, F2, G3) added later if time permits.

**Gate: auto-mock P0 all green (thereafter serving as the CI gate); the `/?demo` cold open reproduces reliably.**

### Step 7 — Polish and Rehearsal

7.1 Visuals: unified type hierarchy, whitespace, and restrained color; compare against `Whiteboard Designs.html` (on conflict the specification prevails);
    pass a readability check once each at 1080p screen-recording size and at phone width.

7.2 Rehearsal: run the voice main path in full ≥2 times per the 5-beat demo script (predict → η=1.1 proven wrong → strategy recognition → "smaller is always safe" → canyon counterexample)
    and record rough cuts; specifically check filler naturalness, verbatim conclusions, and B5 timing
    (the canyon preset timestamp is later than the prediction record); then run it again with a second student strategy (yanking η straight up),
    confirming that the dialogue and challenge really do differ (material for video 1:25–1:45).

**Gate: one complete rough cut with the causal chain clearly visible; any wording/timing problems found have been fed back into prompt fixes.**

### Step 8 — Acceptance, Video, and Submission

8.1 One full passing round of **auto-live P0**: B1–B6 (the complete loop with a real Director), G1 (intercept rt-secret and use the text
    path), H1 (verbatim demo opening + first-round tool calls), I1 (both endpoints 200, retaining response records),
    and I3 (15 minutes of scripted continuous running with no unhandled exceptions).

8.2 Execute the **manual** cases and file records under `docs/acceptance-records/`: A3 (an unfamiliar user gets through without reading instructions),
    **A4 (a user who doesn't know ML has an "aha" moment — not exemptible)**, B7 (the feel of the three-role handoff),
    G2 (no microphone, keyboard only), I2 (clean environment, clone to runnable ≤5 minutes, timed), and I4 (three-state screenshots).

8.3 README: one-sentence positioning, a demo GIF, a ≤3-step Quickstart, Problem / How it works / the core role of
    AI-ML / Pedagogy / Scope & limitations, voice/keyboard/fallback usage, demo mode, and license.

8.4 Video: shoot and edit per the SPEC §10 storyboard — 0:00–0:15 the pain point and target student, 0:15–0:25 positioning + entering class,
    0:25–1:25 the full causal chain, 1:25–1:45 the second-strategy montage (using the 7.2 material), 1:45–2:00 learning outcomes and
    a positioning close; total length ≤2:00; verify captions and UI at phone size.

8.5 Submission: Devpost page copy, the official registration form, and every item in the SPEC §9 pre-demo checklist checked off (including retest records for both fallback
    paths); confirm every hard gate in competition standard §6 item by item. **Submit at least 3 hours early; never cut it close.**

---

## 3. Dependencies

```text
Step 1 ─▶ Step 2 (whiteboard) ──▶ Step 4 (SM+Director) ─▶ Step 5 (Actor) ─▶ Step 6 ─▶ Step 7 ─▶ Step 8
             └▶ Step 3 (bench/figures/summarizer) ─┘
```

Step 2 and Step 3 can run in parallel; Step 4 depends on both.
The video script, README skeleton, and Devpost copy are not on the critical path and can be interleaved at any time from Step 4 onward.

---

## 4. Degradation Order When Behind (Cut In This Order; Do Not Compress Tests Before Cutting)

1. e2e P1 cases (E4/E5/E6, D5, F2, G3, H2) — leave a written exemption rationale.
2. **Runtime polish** for the lesson pack's last three beats (`beat-condition-number`, `beat-fix-dynamics`,
   `beat-transfer-incident`): the assets stay in the pack and can be referenced by the Director, but rehearsal and the video cover only
   the first three beats plus the two challenges `ch-find-max-eta`/`ch-canyon-wall`.
3. The expand/collapse stage overlay (the bench stays permanently in its inline slot; compensate by recording the demo on a large screen).
4. Part-level highlight granularity (keep whole-element highlighting).

**Never cut** (SPEC §7 product core): the Predict → Experiment → Proven Wrong → Rebuild loop,
the misconception menu and directed counterexamples, the canyon causal chain (B5 timing), the experiment recipe, and the dual channels of voice + complete text fallback.
If voice is still unstable after Step 5, record the demo mainly on the text path plus a short voice shot, presented honestly.

---

## 5. Risk Register

| Risk | Signal | Contingency |
|---|---|---|
| Project key `401 insufficient permissions` (observed intermittently) | `check-key` fails at the end of a step | Retry at the API layer (already in the spike); immediately investigate key permissions / swap the key; do not let it surface on submission day |
| Realtime instability / self-interruption / tool race | Step 5 integration | Port the spike fixes directly; if still unstable, follow the §4 degradation order and protect the text main path |
| The Director's 4.2s latency causes dead air in the recording | Step 7 rough cut | Iterate on the Actor filler prompt; pre-cache the first round's response in demo mode |
| A layout-engine edge-case bug ruins the recording | R1–R7 property tests + replay page | Random-sequence property tests in place at Step 2; run the full script through the replay page before recording |
| Not enough time | A critical-path step badly overruns | Execute the §4 degradation order immediately, protecting the fixed acceptance path and the video |

---

## 6. Definition of Done

Governed by the pass criteria in [`e2e-acceptance.md`](./e2e-acceptance.md):
P0 auto-mock all green in CI; one full passing round of P0 auto-live within 24h before submission; all manual cases filed, with A4 not exemptible;
P1 failures have a written exemption. Additionally, every hard gate in [`education-track-winning-standard.md`](./education-track-winning-standard.md)
§6 is checked off.
