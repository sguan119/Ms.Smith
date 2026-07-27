# SPEC — Concept Lab / Prove Me Wrong

> Status: Product and technical specification. This document defines "what is to be built" and "how it is accepted"; it does not prescribe development order, dates, or effort.
> For the product definition see [`IDEA-v2.md`](./IDEA-v2.md); for review and submission standards see
> [`education-track-winning-standard.md`](./education-track-winning-standard.md).
> This file is responsible for system-level product and architecture constraints; implementation rules for specific domains are governed by the corresponding sub-specifications.

## Companion Specifications

- [`whiteboard.spec.md`](./whiteboard.spec.md)
- [`lesson-pack.spec.md`](./lesson-pack.spec.md)
- [`roles.md`](./roles.md)
- [`demo-opening.md`](./demo-opening.md)
- [`Whiteboard Designs.html`](<../Whiteboard Designs.html>) — UI visual design reference

Each of the Markdown specifications above is the single source of truth for its own domain; this file does not restate their content.
`Whiteboard Designs.html` serves only as a UI visual reference; where it conflicts with a specification, the specification prevails.

---

## 1. Product Goal and Scope

One-sentence positioning:

> Gradient descent has never had a lab session — now it does.
> Instead of telling the student directly that they are wrong, the AI assigns an experiment on the spot, targeted at the misconception the student just exposed, so they watch their own judgment get overturned.

The target users are first- and second-year STEM undergraduates hitting the "wall of abstraction" for the first time. The core teaching loop must be:

1. The student predicts first;
2. The bench runs, and places the prediction and the result in the same view;
3. The AI diagnoses from a known misconception library, rather than guessing freely;
4. The AI selects or parameterizes a counterexample experiment;
5. The student rebuilds the concept through hands-on manipulation;
6. Finally, understanding is verified with a fault-diagnosis style task.

Primary demo domain (the only one):

| Domain | Bench | Key counterintuitive moment | Challenge |
|---|---|---|---|
| Machine learning: learning rate | Loss surface and ball | Oscillates and diverges past the critical value; a small learning rate can also zigzag for a long time in a canyon | Find the largest learning rate that converges within a step budget; fix a broken training run |

Applicability boundary: suited to concepts that are "stateful, parameter-adjustable, and counterintuitive in behavior"; it does not cover purely declarative knowledge or pure proof writing.

---

## 2. Verified Technical Constraints

The following conclusions come from [`spike/FINDINGS.md`](../spike/FINDINGS.md) and are architectural inputs, not hypotheses awaiting validation.
This section retains only the system-level constraints not yet absorbed by the sub-specifications; the remaining spike conclusions — latency baselines, verbatim delivery of conclusions, and delegating instantaneous dynamics to the Actor — have been internalized into [`roles.md`](./roles.md).

1. **The loss surface must expose terrain and curvature parameters.** The flagship counterexample "the safe learning rate depends on the terrain" depends on them.
2. **Project key permissions must be verified before the demo.** Both `/v1/responses` and the Realtime secret endpoint must return 200;
   `401 insufficient permissions` is a known risk.

---

## 3. Index of Architectural Constraints

- **The whiteboard uses a deterministic, append-only push-pull blackboard layout, not an infinite canvas.** See
  [`whiteboard.spec.md`](./whiteboard.spec.md) §1–§5.
- **Class state lives in the browser; no database or server-side session state is used.** See
  [`whiteboard.spec.md`](./whiteboard.spec.md) §4, §10, and [`roles.md`](./roles.md) §4, §6.
- **Director, Actor, and Stage Manager have strictly separated duties and share one single class state.** See
  [`roles.md`](./roles.md) §1–§7.
- **A course consists of a human-written lesson plan and an asset library; courses are not generated at runtime.** See
  [`lesson-pack.spec.md`](./lesson-pack.spec.md) §1–§3.
- **Figures and benches may only reference trusted React components inside the repository.** See
  [`lesson-pack.spec.md`](./lesson-pack.spec.md) §3.2, §3.3, §3.5.
- **The demo cold open is the only authorized exception to the normal lesson-plan order.** See
  [`demo-opening.md`](./demo-opening.md).

---

## 4. System Architecture

```text
Browser (command center)
 ├─ Whiteboard layer: board store + deterministic layout engine + element rendering
 ├─ Lesson pack: lesson plan (brief + plan) + asset library (assets + figures + benches + misconceptions)
 ├─ Bench: loss-surface optimizer
 ├─ Event summarization layer: raw interactions ──pure rules──▶ semantic events
 ├─ Stage Manager: event buffering, triggering, context assembly, tool execution
 ├─ Actor: gpt-realtime ⇄ WebRTC
 └─ /api/* (all stateless)
      ├─ /api/director  → /v1/responses
      └─ /api/rt-secret → /v1/realtime/client_secrets
```

Tech stack: Next.js, TypeScript, React, Canvas, Zustand, Zod, Vitest; no database.

Suggested code boundaries:

```text
app/                    # whiteboard home page, dev verification page, stateless APIs
lib/board/              # types, store, reducer, layout engine, rendering
lib/figures/            # teaching figures with no internal state
lib/benches/            # bench contract and loss-surface optimizer
lib/director/           # prompts, tool schemas, trigger rules
lib/actor/              # Realtime session, transcription, text injection, fallback
lib/summarizer/         # pure-rule summarizers for each bench
lib/misconceptions/     # shared TypeScript types, schemas, and pure validation logic only
content/lessons/        # human-written lesson packs; the single data source for misconception instances
tests/                  # pure logic, contract, and integration tests
```

All `Misconception` instances (including cues, counters, and their bench/preset references) may only be defined in
`LessonPack.misconceptions`. `lib/misconceptions/` must not hold domain data, default misconceptions, or copies of lesson
packs; if there is no reusable type or validation logic, that directory need not be created.

---

## 5. Component Specifications

### 5.1 Whiteboard

See [`whiteboard.spec.md`](./whiteboard.spec.md).

### 5.2 Lesson Pack

See [`lesson-pack.spec.md`](./lesson-pack.spec.md).

### 5.3 Director, Actor, and Stage Manager

See [`roles.md`](./roles.md).

### 5.4 Interaction Summarizer

- Each bench type has its own pure-rule summarizer; it does not call an LLM.
- Supports roughly 200 ms debouncing, interval merging, reversal counting, and dwell detection.
- Raw pointer/drag streams do not enter the board store or the model context.
- Outputs semantic events usable for diagnosis, for example "η was tried from 0.5 up to 1.1, with seven reversals near 1.0."

### 5.5 Learning-Rate Bench

**Loss surface**

- State contains at least `{terrain, eta, ball, running}`;
- terrain supports quadratic, valley, and controllable expression forms;
- the critical learning rate is computed from curvature;
- events cover at least drag-eta, run, and reset;
- predicates cover at least converged-within, converged-near-critical, diverged, oscillating, and zigzag.
  All predicates are nullary functions that receive only bench state; parameters such as step budget and tolerance are
  frozen into distinct predicate ids (e.g. `converged-within-40`) when the bench component defines the predicate, and the
  lesson pack and challenges reference only the frozen ids.

### 5.6 Challenges, Misconceptions, and Experimental Assessment

- The learning-rate course maintains a human-validated list of misconceptions that experiments can refute.
- The challenge is the only assessment element, and it is three-part: the student first makes a prediction among options annotated
  with misconceptions, then completes a task on the target bench, and finally a predicate automatically judges the bench state; the
  prediction and the verdict are displayed on the same card. For the schema see [`lesson-pack.spec.md`](./lesson-pack.spec.md) §3.1.
- Clicking a prediction option is a zero-LLM, deterministic diagnostic cue; a wrong option maps directly onto the misconception menu.
- A student prediction has two equivalent sources: selecting an option on the challenge card, or an assertion the student speaks or
  types. Option clicks are recorded directly by the Stage Manager; spoken or written assertions are confirmed by the Director and then
  written into class state as a prediction by the Stage Manager. Both sources equally satisfy the invariant "a student prediction must
  exist before a counterexample is revealed" (see [`roles.md`](./roles.md) §7).
- Fault-diagnosis questions are completed within the bench state space and must be automatically judgeable by a predicate.
- Knowledge points with no bench support may only use an honest fallback; they must not masquerade as a full experiment or assessment.

### 5.7 The "Experiment Recipe" Evidence View

- The "experiment recipe" is a read-only drawer in the class shell outside the whiteboard. It is not a whiteboard element, does not
  consume board space, and is not subject to whiteboard append, layout, or erase rules.
- The Director is responsible for producing the misconception diagnosis, counterexample selection, and rationale; the Stage Manager is
  the only writer of recipe records.
- Once a directed counterexample's `bench_preset` or `bench_set_state` passes schema validation and executes successfully, the Stage
  Manager appends a structured record to the browser class store: `misconceptionId`, `benchId`, the `presetId` actually used or the
  validated `patch`, the Director's rationale, and an in-class sequence number.
- Illegal, rejected, or no-op commands must not produce a recipe record; the Actor, Director, whiteboard elements, and bench components
  must never write records directly.
- The drawer renders records only as structured fields and plain text; it does not execute markup or code.
- Recipe records are part of the declarative browser class state and must be written to localStorage along with the class snapshot; after
  a refresh they are restored together with the whiteboard and the last declared bench preset/params, and are never written to the server.

### 5.8 Product States and Demo Mode

- Empty state: on first entry, guide the user into the single preset learning-rate lesson pack.
- Loading state: explicit feedback.
- Error state: on API or resource failure, show an honest fallback card and allow the class to continue.
- For demo mode see [`demo-opening.md`](./demo-opening.md).

---

## 6. Non-Functional Requirements

### 6.1 Reliability

- The main path shown in the video must be crash-free.
- No database; startup depends only on a single `OPENAI_API_KEY` with the required permissions.

### 6.2 Performance and Latency

- Parameterized counterexamples must apply instantly, without waiting on code generation.
- The target from clone to runnable is no more than five minutes.

### 6.3 Accessibility and Visual Consistency

- For input, captions, and fallback specifications see [`roles.md`](./roles.md).
- Textbook terminology and notation stay in the original language; intuitive explanations can switch to the student's native language.
- Consistent type hierarchy, whitespace, and restrained color; the UI must be readable in a screen recording and on a phone.

### 6.4 Security Boundaries

- **A lesson pack may only contain pre-validated assets, references, and trusted in-repository components; injecting arbitrary code or markup is forbidden.** See
  [`lesson-pack.spec.md`](./lesson-pack.spec.md) §3–§5.
- **Whiteboard commands accept only lesson-pack references and declarative parameters; a wrong ID becomes a validated no-op and is logged.** See
  [`whiteboard.spec.md`](./whiteboard.spec.md) §6.
- **Director, Actor, and Stage Manager must not exceed their authority; all tool calls and state changes must pass schema validation.** See
  [`roles.md`](./roles.md) §1–§6.

---

## 7. Scope Priorities and Explicit Non-Goals

Product core that cannot be removed:

- Bidirectional binding between whiteboard and bench;
- The Predict → Experiment → Proven Wrong → Rebuild loop;
- The misconception menu and directed counterexamples;
- Generative evidence of genuine real-time scheduling in class;
- The voice main path with a complete text fallback.

Scope that may shrink but must not break the core:

1. Support for arbitrary lecture notes is out of scope for v1; use the human-written in-repository lesson pack.
2. Challenge difficulty tiers may be skipped.
3. The class periphery may degrade to a minimal guidance card, but the bench and the proven-wrong loop must hold.

Explicit non-goals:

- A general-purpose tutor, static quiz generator, PDF-to-courseware converter, or lecture-note summarization product;
- Standalone subject courses or benches beyond learning rate and optimization;
- Quantifier games, arbitrary proof writing, and turning purely declarative knowledge into experiments, in v1.

---

## 8. Acceptance Criteria

For the end-to-end acceptance test suite corresponding to this section, see [`e2e-acceptance.md`](./e2e-acceptance.md).

### 8.1 Whiteboard and State

See [`whiteboard.spec.md`](./whiteboard.spec.md).

### 8.2 Full Learning-Rate Loop

The fixed acceptance path must succeed:

1. The challenge prediction stage goes on the board and the student prediction is recorded;
2. `η=1.1` overturns the prediction;
3. The student's random dragging or binary search is summarized into a correct strategy cue;
4. The student says "small learning rates are always safe";
5. The canyon preset appears only after that conclusion;
6. The three-role handoff passes the acceptance in [`roles.md`](./roles.md);
7. The challenge goes on the board and can be judged automatically.

### 8.3 Lesson Pack, Feed Chain, and Generative Evidence

- For lesson-pack acceptance see [`lesson-pack.spec.md`](./lesson-pack.spec.md).
- Execute at least one misconception-triggered directed counterexample; the "experiment recipe" must show a `misconceptionId`,
  `benchId`, `presetId`/`patch`, and rationale consistent with the Director's decision and the actual bench state.
- Illegal, rejected, or no-op bench commands must not produce a recipe record.
- Opening or closing the "experiment recipe" drawer must not change the position, size, or layout of whiteboard elements.
- Refresh the page after generating at least one recipe record; the record must be restored and must remain consistent with the
  rebuilt declared bench state.

### 8.4 Channels and Stability

- For channel acceptance see [`roles.md`](./roles.md).
- Run continuously for 15 minutes with no unhandled errors.

### 8.5 Product Completeness

- Without reading instructions, an unfamiliar user can go from the empty state into the preset learning-rate lesson pack, complete an
  experiment, see a verdict, and get a next step.
- Invite at least one user with no machine-learning background to complete the learning-rate loop; an "aha" moment that can be observed
  or recounted must occur along the way, otherwise the core experience fails acceptance.
- The empty, loading, and error states each have screenshots and an automated or manual acceptance record.
- For demo acceptance see [`demo-opening.md`](./demo-opening.md).

---

## 9. Pre-Demo Checklist

- [ ] Using the demo project key, request `/v1/responses` and the Realtime client-secret endpoint; both return 200.
- [ ] In a clean environment, clone and start the project per the README and reach the runnable demo main path within five minutes.
- [ ] Deliberately disconnect or disable Realtime and complete the entire main flow through the text-only path, following the degradation rules in [`roles.md`](./roles.md) §6.
- [ ] In an environment with no microphone permission, complete the entire main flow with keyboard input only, and confirm that the same class state is reused.

---

## 10. Generative Evidence and Delivery Constraints

Eligibility, scoring, and hard submission gates for the Prometheus July AI Challenge are governed solely by
[`education-track-winning-standard.md`](./education-track-winning-standard.md);
this section only adds the generative evidence, demo content, and engineering acceptance specific to this project, and does not redefine competition requirements.

The product must be able to answer "is this just a hand-written sim plus a chat box":

1. The lesson pack presets assets and the lesson-plan skeleton; branch selection, timing, and the actual class path are decided in real time by the Director, and all board writing is produced by live tool calls — never a replay.
2. The canyon counterexample must appear only after the student says "small learning rates are always safe," and the video must capture the causal chain clearly.
3. The same bench produces different dialogue and challenges for different wrong strategies.
4. The "experiment recipe" (§5.7) shows the misconception, preset/patch, and rationale actually used in the current session.

The README must contain:

- One-sentence positioning, a demo GIF, and a Quickstart of no more than three steps;
- Problem, How it works, the core role of AI/ML, Pedagogy, Scope & limitations;
- Voice/keyboard/fallback usage, demo mode, license, and any required attribution.

The demo video must:

- Run no longer than 2:00 (2 minutes) in total, and be submitted as a link the judges can access;
- Show the real running product, without passing off a mockup;
- Explicitly explain how the AI/ML reads student behavior, diagnoses misconceptions, and changes subsequent teaching;
- Center on the learning-rate prediction, the proven-wrong moment, strategy recognition, and the canyon counterexample causal chain;
- Keep captions and UI readable at phone size.

Video content acceptance order (2:00 total):

| Time | What must be conveyed |
|---|---|
| 0:00–0:15 | The concrete pain point of learning abstract concepts, and the target student |
| 0:15–0:25 | One-sentence positioning, entering the preset learning-rate lesson pack, first appearance of the whiteboard class |
| 0:25–1:25 | The full learning-rate causal chain: predict first, η=1.1 overturns it, AI recognizes the search strategy, "smaller is always safe," canyon counterexample |
| 1:25–1:45 | Use a second student strategy or a short montage to prove the AI changes its teaching based on behavior, rather than following a fixed script |
| 1:45–2:00 | Observable learning outcomes, the "these subjects now have lab sessions" positioning, and educational impact |

Hard submission gates for the competition (consistent with §3.2 and §6 of the competition standard):

- All members are at least 13 years old, are currently students, are not entering as a company or professional organization, and meet regional eligibility requirements;
- The project is an AI/ML educational tool, and AI/ML is a core feature;
- A runnable prototype is ready;
- A video of no more than 2:00 shows the real product and explains why the project was built and how it works;
- A source-code repository accessible to judges is ready;
- The Devpost project page description is complete;
- The official registration form has been submitted.

Project engineering acceptance additionally requires:

- The README and video explicitly state the target student, the concrete educational problem, the core role of AI/ML, and the observable learning outcomes;
- Every item in §9 "Pre-Demo Checklist" is checked, with retained records of endpoint responses, startup time, and retests of both fallback paths.

---

## 11. Superseded Decisions Kept On Record

The following approaches have been superseded by later specifications and must not be reimplemented:

| Old approach | Authoritative document |
|---|---|
| Generating lesson JSON in real time after uploading arbitrary lecture notes | [`lesson-pack.spec.md`](./lesson-pack.spec.md), [`roles.md`](./roles.md) |
| Runtime codegen benches, hidden-iframe validation, retry on failure | [`lesson-pack.spec.md`](./lesson-pack.spec.md) |
| Whiteboard as a scrollable main column plus a wide stage | [`whiteboard.spec.md`](./whiteboard.spec.md) |
| The AI can move elements or call `moveToSection` | [`whiteboard.spec.md`](./whiteboard.spec.md) |
| `arrow-highlight` is an element type | [`whiteboard.spec.md`](./whiteboard.spec.md) |
| The Actor only reads aloud and does no math | [`roles.md`](./roles.md) |
| The Actor may polish the Director's judgments on its own | [`roles.md`](./roles.md) |
| The lesson pack is an unordered asset library with the Director scheduling freely | [`lesson-pack.spec.md`](./lesson-pack.spec.md), [`roles.md`](./roles.md) |
| The directed pack's "always-on Director" and `GENERATE` generation route | [`roles.md`](./roles.md) |
