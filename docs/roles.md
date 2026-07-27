# SPEC — Director, Actor, and Stage Manager

> **Document definition:** This file is the authoritative specification for the three class-orchestration roles. It defines the
> responsibility boundaries, interfaces, handoff flow, tool permissions, degradation behavior, and testable invariants of the
> Director, Actor, and Stage Manager.
> For system-level goals see [`SPEC-main.md`](./SPEC-main.md); for the lesson-plan execution contract see
> [`lesson-pack.spec.md`](./lesson-pack.spec.md); for the whiteboard tool contract see
> [`whiteboard.spec.md`](./whiteboard.spec.md).

---

## 1. Role Boundaries

| Role | Implementation | Input | Output |
|---|---|---|---|
| **Director** | gpt-5.6, called via `/v1/responses` | Current lesson-plan beat, board JSON, bench snapshot, semantic events, conversation tail | Beat judgment, misconception diagnosis, tool calls, counterexample selection, conclusions to be delivered verbatim |
| **Actor** | gpt-realtime, over a Realtime GA WebRTC connection | Student voice/text, the `brief` injected at class start, conclusions injected by the Director, approved tool results | Voice, captions, natural filler, instantaneous-dynamics explanation, approved whiteboard/bench tool calls |
| **Stage Manager** | Deterministic in-browser code | Student input, challenge events (prediction clicks and predicate verdicts), summarizer semantic events, board/bench state, Director responses | Triggering the Director, validating and executing commands, recording experiment recipes, running challenge predicate verdicts, injecting conclusions into the Actor, maintaining class context |

Hard boundaries:

- Only the Director may diagnose misconceptions, select counterexamples, and decide when to reveal them.
- The Actor may compute and explain the instantaneous dynamics corresponding to the current experiment parameters, but must not diagnose, select counterexamples, or generate state parameters.
- The Stage Manager is responsible only for orchestration and validation; it makes no pedagogical judgments.
- The three roles share one single class state; no forked state may be created for voice, text, or fallback.
- An Actor-only architecture is out of scope.

---

## 2. Director

### 2.1 Interface

- Must call gpt-5.6 via `/v1/responses`; paths that need "tool calls + reasoning" must not use
  chat/completions.
- The Director is triggered by the Stage Manager on events; it does not hold a permanently open session.
- Each round's input contains only structured class state, semantic events, and the necessary conversation tail; it must not receive raw pointer/drag streams.
- Each round must output the current beat id for trace debugging.
- All tool calls must pass schema validation.

### 2.2 Responsibilities

- Advance the teaching mainline according to the human-written `plan`, and decide branches and off-script recovery.
- Diagnose from the misconception menu defined by the lesson pack; it must not create diagnoses freely.
- Ensure the student has already made a prediction before a counterexample is revealed; the prediction may be a challenge option click, or an assertion the student speaks or types — the latter is confirmed by the Director and then recorded by the Stage Manager.
- Select human-calibrated presets; when necessary, generate a patch constrained by schema and range.
- Decide how and when to set up the garden path.
- Produce explicit conclusions and hand them to the Actor for verbatim delivery.
- Post challenges, summaries, and next steps.
- After going off-plan to recover, it must return to the current beat's `goal`.

### 2.3 Restrictions

- Must not invent the course mainline, whiteboard content, or new misconceptions in real time.
- Must not pass free text, inline markup, coordinates, sizes, or a board index into whiteboard commands.
- Must not apply a preset that would reveal the counterexample result before the student has predicted.
- Must not ask the Actor to weaken, polish, or unilaterally supplement an already confirmed conclusion.

---

## 3. Actor

### 3.1 Interface

- Uses the Realtime GA interface.
- The client secret comes from `POST /v1/realtime/client_secrets`.
- SDP exchange uses `POST /v1/realtime/calls`.
- The old beta connection form is not used.
- The `brief` is injected once at class start; the teaching route is not maintained by the Actor.

### 3.2 Responsibilities

- Handle voice input/output, live transcription, keyboard text injection, and user interruptions.
- Provide natural filler while waiting on the Director, but must not manufacture new facts.
- Deliver Director-confirmed conclusions verbatim, without weakening, hedging, or rewriting them.
- Compute and explain the instantaneous dynamics for the parameters the student has currently selected.
- Call registered and approved whiteboard/bench tools during explanation. The Actor's registered tools are fixed as:
  `board_highlight`, `board_clear_highlight`, `bench_read`, `expand`, `collapse`;
  the remaining whiteboard commands (`board_add`, `bench_preset`, `bench_set_state`, `board_break`, `erase`)
  may only be issued by the Director.
- When uncertain, wait for the Director rather than writing teaching content on its own.

### 3.3 Restrictions

- Must not diagnose misconceptions.
- Must not reveal counterexamples early.
- Must not select presets or generate bench state patches on its own.
- Bench state may come only from a human preset, or a patch provided by the Director that has passed schema validation.
- Instantaneous-dynamics computation is for explanation only and must not be written directly into bench state.

---

## 4. Stage Manager

The Stage Manager runs in the browser and executes in the following order:

1. Collect challenge prediction and verdict events, student input, and summarizer semantic events.
2. Decide whether the Director needs to be called, using deterministic trigger rules.
3. Assemble the current beat, board JSON, bench snapshot, semantic summary, and conversation tail.
4. Call the Director.
5. Validate the returned beat id, tool names, reference ids, preset/patch, and parameter ranges.
6. Execute legal tool calls in the returned order; write an experiment recipe once a directed counterexample has been applied successfully; illegal calls become no-ops and log an error.
7. Inject the Director-confirmed conclusion into the Actor verbatim.
8. Update the shared class context so that voice, captions, keyboard, and text-only fallback all use the same state.

Recording student predictions is done by the Stage Manager: challenge option clicks are recorded directly; a spoken or written
assertion is written into class state only after the Director confirms it is a prediction — the Stage Manager does not decide
on its own whether an assertion constitutes a prediction (it makes no pedagogical judgments).

Challenge verdicts are produced by the Stage Manager: it evaluates the predicate specified by the lesson pack against the target
bench state (see [`lesson-pack.spec.md`](./lesson-pack.spec.md) §3.1). This is deterministic code and
passes through no model.

Experiment recipes are likewise written deterministically by the Stage Manager: it only copies the already validated Director
diagnosis, rationale, and the bench/preset/patch reference that actually executed successfully; it adds no pedagogical judgment of
its own. The recipe is the data source for the read-only view outside the whiteboard; the Actor, Director, and bench components have
no direct write access. For detailed fields and acceptance see
[`SPEC-main.md`](./SPEC-main.md) §5.7, §8.3.

The Stage Manager must not:

- Diagnose or select counterexamples on its own based on student content;
- Modify the Director's conclusions;
- Write raw high-frequency interaction streams into the board store or the model context;
- Persist class state on the server;
- Bypass lesson-pack, whiteboard, or bench schemas.

---

## 5. One Handoff Round

```text
Student input / challenge / bench interaction
          │
          ▼
Pure-rule summarizer ──semantic events──▶ Stage Manager
                              │
                     trigger condition met
                              ▼
                    Director (gpt-5.6)
                       │             │
                  tool calls    confirmed conclusion
                       │             │
                       ▼             ▼
              Stage Manager      Actor injection
                validate & run       │
                       │             ▼
                       └──────▶ voice + captions
```

While the Director is running, the Actor may provide natural filler. Once tool calls have finished executing, the Stage Manager
then injects the confirmed conclusion corresponding to the result.

---

## 6. Latency, Permissions, and Degradation

- Verified baselines: Actor first-audio median about 1.0 second, Director chain about 4.2 seconds; the Actor's natural filler should cover a window of roughly
  3 seconds.
- Before the demo, confirm that both `/v1/responses` and `/v1/realtime/client_secrets` return 200.
- When Realtime is unavailable, switch to the gpt-5.6 text-only path and continue using the same board, bench, and conversation state.
- With no microphone, keyboard input must be able to complete the same class main path.
- API routes stay stateless; class state exists only in the browser.

---

## 7. Testable Invariants

1. **Diagnosis ownership.** Only the Director outputs misconception diagnoses; neither the Actor nor the Stage Manager can create a diagnosis.
2. **Prediction first.** Before any counterexample-revealing preset executes, a student prediction must exist in state — either a challenge
   option click, or a spoken/written assertion confirmed by the Director and recorded by the Stage Manager.
3. **Conclusion fidelity.** The confirmed conclusion injected into the Actor is verbatim identical to the Director's output.
4. **Tool legality.** Unknown tools, wrong reference ids, out-of-range patches, and unauthorized Actor tool calls are all no-ops and
   log an error.
5. **Event denoising.** Director input contains only summarized semantic events, never raw pointer/drag streams.
6. **Call order.** The Stage Manager executes legal tool calls in the order the Director returned them, and injects the conclusion after execution.
7. **Single state.** Across switches between voice, keyboard, and text-only fallback, the board, bench, and conversation context are continuous.
8. **Actor boundary.** The Actor's instantaneous-dynamics computation never directly changes bench state.

---

## 8. Out of Scope

- Actor-only diagnosis or teaching scheduling.
- A permanently online Director.
- The Actor generating presets, patches, misconceptions, or course content on its own.
- The Stage Manager using an LLM for event summarization, trigger decisions, schema validation, or challenge verdicts.
- Maintaining separate class state for different input channels.
