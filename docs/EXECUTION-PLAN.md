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

- [ ] Initialize Next.js + TypeScript + Zustand + Zod + Vitest, with directories set up per the code boundaries in SPEC §4.
- [ ] `scripts/check-key.mjs`: verify both endpoints return 200 (reuse the spike's retry logic).
- [ ] Migrate the lesson pack into `content/lessons/`, and rework the validation tests under `lesson pack/` into a Vitest suite covering the
      nine checks in lesson-pack §5, and make it pass (the component registry is temporarily stubbed; the predicate table is filled in with Step 3).

**Gate: `npm run dev` shows an empty page; lesson-pack validation is green in `npm test`.**

### Step 2 — Whiteboard Core

- [ ] `lib/board/`: types, reducer, store, deterministic layout engine (newspaper flow, R1–R7).
- [ ] The minimum test set 1–8 from whiteboard §12 is all green (including property tests for monotonicity/no-overlap/no-overflow on random sequences).
- [ ] Six element renderers (note/formula/challenge/takeaway/figure/bench slot) + KaTeX
      (degrade to plain text on render failure).
- [ ] `app/dev/board/`: a scripted command replay page, for verifying layout invariants by eye.

**Gate: the replay page runs a script sequence covering column switches, board breaks, erase, and highlight, with positions never moving.**

### Step 3 — Bench, Figures, and Summarizer (No Dependency on Step 2; Can Run in Parallel)

- [ ] `lib/benches/quadratic-optimizer`: `{terrain, eta, ball, running}`, with terrain exposing curvature
      (the flagship canyon counterexample depends on it, SPEC §2 item 1); the Bench contract
      `getState/setState/subscribe/predicates`; all 9 lesson-pack presets applicable.
- [ ] A frozen-parameter predicate table covering every `predicateId` referenced by the lesson pack's 4 challenges; predicate unit tests.
- [ ] `lib/summarizer/`: debouncing, interval merging, reversal counting, dwell detection; semantic events of the form "0.5→1.1, seven reversals near 1.0"
      have tests.
- [ ] `lib/figures/`: the lesson pack's 4 figures (React Canvas/DOM, no SVG), stable part ids, props-driven highlighting.
- [ ] expand/collapse stage overlay (portal, transient state not lost).

**Gate: on the dev page, manually complete "drag η → run → diverge → switch preset", with the summarizer printing correct semantic events to the console.**

### Step 4 — Stage Manager + Director (Text-Only End to End)

- [ ] `/api/director`: stateless forwarding to `/v1/responses` (gpt-5.6, tool schemas, beat id returned).
- [ ] `lib/director/`: prompts (including the two leftover spike corrections, "prediction first" and "conclusions verbatim"),
      tool schemas, deterministic trigger rules.
- [ ] Implement the Stage Manager's eight steps per roles.md §4: triggering, context assembly, schema validation, in-order execution,
      no-op logging, conclusion injection, shared class state.
- [ ] The three-part challenge: click records the prediction (zero LLM) → bench manipulation → predicate verdict shown on the same card.
- [ ] The experiment recipe drawer (read-only, outside the whiteboard, Stage Manager as sole writer).
- [ ] localStorage snapshot + refresh restore (declarative state + recipe records).
- [ ] Unit/contract tests for the eight invariants in roles.md §7.

**Gate: the keyboard text-only path completes the seven-step fixed acceptance path in SPEC §8.2 (the behavior of B1–B6, with a real Director).**

### Step 5 — Actor Voice

- [ ] `/api/rt-secret` + Realtime GA WebRTC wiring (port the SDP retry and tool-call race fix from the spike's
      `residual-eval.html` directly).
- [ ] One-time brief injection at class start; verbatim injection of Director conclusions; the Actor tool subset
      (`board_highlight/board_clear_highlight/bench_read/expand/collapse`) registered, with over-privilege forced to a no-op on the
      Stage Manager side.
- [ ] Captions always on (bidirectional transcription); keyboard text injection into the same session; interruption works; echoCancellation to prevent self-interruption.
- [ ] Filler phrasing covering the Director's ≈4.2s window; seamless degradation to the Step 4 text path when Realtime cannot connect (same state).

**Gate: the voice main path completes the same fixed acceptance path, and cutting Realtime mid-way transitions to the text path without losing state.**

### Step 6 — Product Completeness and Demo Mode

- [ ] Empty/loading/error states + honest fallback cards (G4 behavior).
- [ ] `/?demo`: verbatim opening line + first-round Director tool calls (may be pre-cached), and the transition logic when the student says "start from the beginning".
- [ ] Stand up the e2e auto-mock P0 suite (Playwright, groups A/C/D/E/F/G/H) and get it all green.

**Gate: auto-mock P0 all green; `/?demo` cold open reproduces reliably.**

### Step 7 — Polish and Rehearsal

- [ ] Visual polish: type hierarchy, whitespace, readability in screen recordings and on phones (reference `Whiteboard Designs.html`; on conflict the specification prevails).
- [ ] Fully rehearse the voice main path against the 5-beat demo script and record a rough cut, checking filler, verbatim conclusions, and B5 timing.

**Gate: one complete rough cut in which the causal chain (predict → η=1.1 proven wrong → strategy recognition → "smaller is always safe" → canyon) is clearly visible.**

### Step 8 — Acceptance, Video, and Submission

- [ ] One full passing round of auto-live P0 (group B, G1, H1, I1, I3 fifteen-minute stability).
- [ ] Execute the manual cases and file records under `docs/acceptance-records/`: A3 unfamiliar user, **A4 the "aha" moment
      (no exemption allowed)**, B7, G2, I2 five-minute cold-start timing, I4 three-state screenshots.
- [ ] README: one-sentence positioning, GIF, ≤3-step Quickstart, Problem/How it works/the AI's role/Pedagogy/
      Scope, fallback usage, demo mode, license.
- [ ] Shoot and edit per the 2:00 storyboard in SPEC §10 (0:15 pain point → 0:25 entering class → 1:25 full causal chain →
      1:45 second-strategy montage → 2:00 learning outcomes); verify captions at phone size.
- [ ] Devpost page, official registration form, and every item in the SPEC §9 pre-demo checklist checked off with response records retained.
- [ ] **Submit at least 3 hours early; never cut it close.**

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
