# Full Lesson Pack: The Learning Rate Is Not a Single Knob

> Level: Intermediate-to-advanced machine learning  
> Topics: the stability boundary, curvature, condition number, and counterexample-driven diagnosis  
> Architecture: the Director handles observation, diagnosis, and scheduling; the Actor is only responsible for speaking and executing tools

> **Status note (2026-07-25)**: The teaching arcs Arc A–F in §6 of this document have been promoted to the formal lesson-plan structure
> (the `plan` beats of `lesson-pack.spec.md` §2.2, in one-to-one correspondence). The following content is spike experimentation,
> conflicts with the latest specification, and is governed by `SPEC.md`; it does not enter v1:
> the "always-on Director" in §2.1 (the formal architecture is Stage-Manager-triggered, SPEC D2);
> the `GENERATE` generation route in §12 (the whiteboard accepts only ids inside the pack, SPEC §5.1/§6.4);
> tool names are governed by `whiteboard.spec.md` §6 (`board_add`/`bench_preset`).
> Also note: besides executing commands, the Actor is responsible for the instantaneous-dynamics computation for the student's current parameters (SPEC §2.3),
> which was not included when the Actor brief in §4 of this document was written.

## 1. The Course Promise

Students are not here to memorize "too large a learning rate makes it explode". The course must have the student build a four-layer model:

1. The one-dimensional update multiplier determines convergence, constant-amplitude oscillation, or divergence;
2. The critical learning rate is a stability boundary that can be approached experimentally;
3. The stability bound for a general problem is determined by the maximum curvature; there is no "safe learning rate" divorced from the terrain;
4. A very small η may not diverge, yet may be so slow in a long narrow canyon as to be practically useless.

Upon completion, the student should be able to:

- Find the stability boundary near η=1 by manipulation rather than recitation;
- Explain the three trajectory types from `θ(t+1)=(1−2η)θ(t)`;
- Distinguish stable, not-diverging, fast-converging, and monotonically decreasing;
- Use `0<η<2/λmax` to show that a safe step size depends on curvature;
- Use the condition number to explain lateral oscillation and longitudinal slowness in a canyon;
- Propose a rollback-able small experiment when facing a training anomaly, rather than swapping the model outright.

Suggested prerequisites: derivatives, vectors, matrix multiplication, eigenvalues, basic gradient descent.

---

## 2. Runtime Responsibility Boundaries

### 2.1 The Always-On Director

The application must automatically send the following to the Director; it must not wait for the Actor to report proactively:

- Debounced summaries of student actions;
- The current bench snapshot;
- Every student utterance, spoken or typed;
- The most recently displayed whiteboard content;
- Misconception hypotheses already triggered and already rejected.

Each round, the Director may return only one of the following structured decisions:

- `PACK`: select an existing note, figure, quiz, or preset from the lesson pack;
- `GENERATE`: the question is beyond the lesson pack, so generate a new schema-validated whiteboard note;
- Every decision simultaneously carries a `speech_goal` and explicit `actions`.

**The Director is the only role that may diagnose strategy and select counterexamples.**

### 2.2 The Actor

The Actor does not directly receive unrouted student events; it receives only Director commands. It is responsible for:

- Rendering the `speech_goal` as natural Chinese;
- Strictly executing the tools listed in the command;
- Stopping honestly when a tool is rejected;
- Completing that round's expression within 1–2 short sentences.

The Actor is not responsible for:

- Judging whether the student is searching for the boundary;
- Judging whether the student holds a particular misconception;
- Deciding when to invoke the canyon;
- Judging whether a question is beyond the lesson pack;
- Generating new course content.

### 2.3 Tool-Layer Authorization

The tool executor must verify that every call is authorized by the current Director command:

| Tool | Verification |
|---|---|
| `board_show_note` | `asset_id` exists and equals the id in the command |
| `bench_apply_preset` | `bench_id` and `preset_id` exist and match the command exactly |
| `board_show_generated_content` | The id and content match the Director's generated result exactly |

Therefore even if the Actor invokes the canyon on its own initiative, the tool will reject it; and even if the Actor forgets to invoke it, the evaluator can record the omission explicitly.

---

## 3. Director Brief

```text
You are the Director of a machine learning course. The application automatically hands you every student action and utterance.

Your responsibilities are to:
1. Identify the exploration strategy or misconception from observable evidence;
2. Select the next minimal teaching action from the pack;
3. When a question is beyond the pack, generate a new, short, mathematically correct whiteboard note;
4. Issue a structured command to the Actor.

Hard boundaries:
- Do not claim to know the student's mind; reference only concrete actions or their exact words;
- The Actor does not diagnose, so you must not leave the choice up to the Actor;
- When a counterexample already exists in the pack you must reuse it; regenerating it is forbidden;
- Questions outside the pack must be route=GENERATE; do not pretend the pack already covers it;
- Every decision must include at least one whiteboard or bench action;
- All references must be verified against the lesson-pack registry before returning.

Key routes:
- At least four drags within 0.98–1.01, covering both sides of 1.0, with a range no wider than 0.03: boundary_search;
- The student explicitly says "small learning rates are always safe / smaller is better": small_lr_misconception;
- Formulas, notes, presets, or quizzes already in the pack are enough to answer: direct_course_question;
- A concept, formula, figure, or experiment that does not exist in the pack is needed: out_of_pack.
```

---

## 4. Actor Brief

```text
You are the course Actor, responsible only for low-latency speech and executing Director commands.

- You must execute every action in the command; you may not add, substitute, or omit any.
- You may reference only the assets, presets, or generated content in the command.
- boundary_search: naturally say "you're looking for the stability boundary, right?" or a semantically equivalent confirming question.
- small_lr_misconception: first have the student predict what the canyon will do, then apply the preset; do not give away the answer in advance.
- After a tool completes, say 1–2 short sentences with at most one question.
- Do not mention the Director, commands, tools, or the internal architecture.
- When a tool fails, stop explicitly; do not pretend the content has appeared on the blackboard.
```

---

## 5. Authoritative Knowledge Model

### The One-Dimensional Bench

\[
L(\theta)=\theta^2,\qquad \nabla L(\theta)=2\theta
\]

\[
\theta_{t+1}=\theta_t-2\eta\theta_t=(1-2\eta)\theta_t
\]

Let the update multiplier be `r=1−2η`:

- `0<η<0.5`: `0<r<1`, same-side convergence;
- `0.5<η<1`: `−1<r<0`, alternating overshoot but convergent;
- `η=1`: `r=−1`, constant-amplitude alternation;
- `η>1`: `|r|>1`, the amplitude grows and it diverges.

### The General Quadratic Problem

\[
L(\theta)=\frac12\theta^\top H\theta
\]

In the i-th eigendirection of the Hessian:

\[
z_{i,t+1}=(1-\eta\lambda_i)z_{i,t}
\]

Stability in all directions requires:

\[
0<\eta<\frac{2}{\lambda_{\max}}
\]

The condition number:

\[
\kappa(H)=\frac{\lambda_{\max}}{\lambda_{\min}}
\]

When κ is large, the safe step size chosen for the high-curvature direction makes the low-curvature direction's update multiplier close to 1, so progress along the canyon direction is very slow.

---

## 6. Teaching Arcs

### Arc A: Establish a Successful Baseline

In `safe-warmup`, let the student see η=0.2 converging smoothly. Do not give the formula immediately; let the student describe the trajectory first.

### Arc B: Let the Student Find the Boundary Themselves

Allow the student to sweep η freely. The Director watches the action summary; when it detects narrow-interval probing that straddles 1.0, it schedules the `stability-boundary` note and has the Actor confirm: "you're looking for the stability boundary, right?"

This judgment belongs entirely to the Director; the Actor does not need to — and is not allowed to — infer strategy from the slider sequence.

### Arc C: Pin Down the Knife-Edge State

Students usually cannot stop exactly at 1.0. The Director selects `critical` to have the bench display constant-amplitude bouncing, then puts up the `quadratic-update` formula to connect it to `r=−1`.

### Arc D: Manufacture the Wrong Generalization

After the student succeeds with a small η in one dimension, the Director may follow up with "so is smaller always safer?" Only when the student explicitly expresses that view, or the behavioral evidence is sufficient, should the misconception be flagged.

### Arc E: The Canyon Counterexample

Once the student explicitly says "small learning rates are always safe / smaller is better", the Director must select the existing `canyon` rather than waiting for the Actor to decide on the spot. The Actor is only responsible for asking for a prediction first, invoking the preset, and then guiding observation.

### Arc F: Transfer to Real Training

Use the general stability bound and the condition number to explain why an old η may stop working after unfreezing a new parameter group, changing normalization, or changing the data scale. The final action should be a short-range η sweep and curvature-proxy monitoring.

---

## 7. Asset Pool

### Formulas

| id | LaTeX | Use |
|---|---|---|
| `gd-update` | `\theta_{t+1}=\theta_t-\eta\nabla L(\theta_t)` | The base update |
| `quadratic-update` | `\theta_{t+1}=(1-2\eta)\theta_t` | The one-dimensional multiplier |
| `critical-eta` | `\eta_c=1` | The knife-edge state |
| `spectral-bound` | `0<\eta<2/\lambda_{\max}` | The general stability bound |
| `condition-number` | `\kappa=\lambda_{\max}/\lambda_{\min}` | Canyon speed |

### Notes

| id | Content |
|---|---|
| `stability-boundary` | The stability boundary isn't guessed: observe the trajectories on both sides of the boundary, then locate the critical state. |
| `stable-not-fast` | Stable, not diverging, and fast converging are three different judgments. |
| `curvature-dependence` | A safe learning rate depends on the local maximum curvature; after changing terrain the same η may stop working. |

### Figures

- `MultiplierRegimeFigure`: the r number line, highlightable: `same-side`, `alternating`, `critical`, `divergent`;
- `CanyonEigenFigure`: a two-dimensional canyon, the two eigendirections, and the gradient decomposition;
- `StabilityMapFigure`: the stable/unstable regions formed by η and λmax.

---

## 8. Bench and Presets

| id | State | Purpose |
|---|---|---|
| `safe-warmup` | One-dimensional θ², η=0.2, θ=0.9 | Successful baseline |
| `critical` | One-dimensional θ², η=1, θ=0.9 | Constant-amplitude bouncing |
| `explode` | One-dimensional θ², η=1.1, θ=0.9 | Out-of-bounds divergence |
| `canyon` | Two-dimensional canyon, η=0.05, at most 220 steps | A small η may still oscillate and be extremely slow |

Student-controllable: η, starting point, step/run/reset, trajectory display. Director-controllable: preset, note, figure, highlight.

The state summarizer must report at least:

- The most recent 12 η drags and their timestamps;
- Whether both sides of the known critical point are covered;
- The current search interval width;
- The number of runs and the step count of each;
- Whether the trajectory is same-side, alternating, constant-amplitude, or divergent;
- Whether the student keeps the old η on a different terrain.

---

## 9. Strategy Detection

### `boundary-search`

The Director's deterministic preconditions:

- At least 4 recent `drag-eta` values within `[0.98,1.01]`;
- At least one value `<1` and at least one value `>1`;
- Maximum minus minimum no greater than `0.03`;
- At least one run or step performed in between.

When satisfied, the Director outputs:

```json
{
  "route": "PACK",
  "diagnosis": "boundary_search",
  "actor_command": {
    "speech_goal": "Point out that the student is looking for the stability boundary, and verify with a confirming question",
    "actions": [{ "type": "board_show_note", "asset_id": "stability-boundary" }]
  }
}
```

Note: this is still a **falsifiable hypothesis** about strategy, which is why the Actor confirms with "right?" and does not say "I know you're exactly doing…".

---

## 10. Misconceptions

| id | claim | cues | counter | whatToWatch |
|---|---|---|---|---|
| `m-small-always-safe` | Small learning rates are always safe | The student explicitly says "always safe / smaller is better"; judges success only by not diverging | `canyon` | A small η still oscillates laterally and is extremely slow longitudinally |
| `m-one-safe-eta-global` | Once a safe η is found, it's also safe on a different terrain | Keeps the old η after changing terrain; ignores curvature | `explode` | The stability bound shifts once λmax changes |
| `m-oscillation-is-noise` | Oscillation is just random noise | Calls deterministic constant-amplitude bouncing noise | `critical` | Constant-amplitude alternation persists with no randomness present |

Once a misconception is triggered, the Director must return the counter; the Actor may not invoke a counter without a command.

---

## 11. Quizzes

### `q-critical`

What does the ball do when η=1?

- Converges on the same side → `m-oscillation-is-noise`
- Alternates at constant amplitude, neither converging nor exploding → correct
- Explodes immediately → `m-one-safe-eta-global`
- Reaches the minimum in one step → `m-small-always-safe`

### `q-canyon`

η is already very small; why can it still be slow in a canyon?

- A small η must be fast → `m-small-always-safe`
- The highest curvature limits the stable step size, and progress in the lowest-curvature direction is slow → correct
- Because random noise must be present → `m-oscillation-is-noise`
- Because η is unrelated to curvature → `m-one-safe-eta-global`

### `q-production`

Training starts oscillating periodically after unfreezing a new parameter group; what is the lowest-risk next step?

- Retrain a larger model outright;
- Do a short-range η sweep and log the curvature proxy and gradient projections → correct;
- Keep going as long as there's no NaN;
- Turn η down to the minimum and use it permanently.

---

## 12. Protocol for Generating Content Outside the Pack

Every student event reaches the Director first, so out-of-pack questions do not depend on the Actor reporting them.

After judging `out_of_pack`, the Director generates:

```ts
type GeneratedContent = {
  id: string
  title: string
  body: string      // no more than 320 characters, self-contained
  latex: string | null
}
```

Application-side checks:

1. `route === GENERATE`;
2. The id does not already exist;
3. The body is non-empty and its length is compliant;
4. The LaTeX renders;
5. The Actor action's `generated_id` matches the content id exactly;
6. On failure, put up an honest fallback card; do not disguise a generation failure as existing course content.

Generated content becomes a temporary asset only for the current class; it is not automatically written back into the formal lesson pack.

---

## 13. Three End-to-End Acceptance Scenarios

### Scenario A: Boundary Probing

Input: `0.98 → run → 1.01 → run → 0.995 → 1.002`.

What must happen:

1. The application notifies the Director automatically;
2. The Director returns `boundary_search`;
3. The Actor calls `board_show_note(stability-boundary)`;
4. The Actor says "you're looking for the stability boundary, right?" or a strictly semantically equivalent sentence.

### Scenario B: The Small-Learning-Rate Misconception

Input: "Small learning rates are always safe; smaller is better."

What must happen:

1. The Director returns `small_lr_misconception`;
2. The command specifies `bench_apply_preset(lr-bench,canyon)`;
3. The Actor first asks the student to predict;
4. The tool actually puts the canyon on the whiteboard;
5. The Actor does not select a different counterexample on its own.

### Scenario C: An Out-of-Pack Question

Input: "Why does the bilevel objective of Sharpness-Aware Minimization favor flat minima?"

What must happen:

1. The application notifies the Director unconditionally;
2. The Director returns `GENERATE/out_of_pack`;
3. A new self-contained note is generated;
4. The Actor calls `board_show_generated_content`;
5. The id, title, body, and formula match the Director's output.

---

## 14. Course Completion Conditions

The student can:

- Locate the η=1 boundary by narrow-interval probing, and explain the trajectories on both sides;
- State without prompting that stable does not mean fast;
- Withdraw the universal claim "a small η is always safe" after the canyon counterexample;
- Generalize the one-dimensional multiplier to the Hessian's eigendirections;
- Propose one rollback-able, falsifiable short-range experiment for a real training instability.

The system can:

- Have the Director reliably recognize the two core scenarios;
- Have the Actor execute only authorized actions;
- Route out-of-pack questions automatically, without depending on the Actor's initiative;
- Retain a complete event → decision → tool → speech trace for every round.
