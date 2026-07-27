# Lesson Pack: Why Training Circles Around in a Canyon

> Level: Intermediate-to-advanced machine learning · Topics: curvature, condition number, stability, momentum, and preconditioning
>
> Target student: someone who has already studied gradient descent, derivatives, and basic linear algebra, but cannot yet predict optimizer behavior from the geometry of the loss surface.
>
> Core question: **Why does the same learning rate work quickly in a round bowl, yet oscillate back and forth in a long narrow canyon?**

This is not "gradient descent, explained one more time". The student needs to connect two-dimensional geometry, the eigenvalues of the Hessian, discrete dynamical systems, and optimizer design into one causal chain, and then fix a non-converging training run through experiment.

---

## 1. Learning Outcomes

After completing the course, the student should be able to:

1. Derive the stable learning-rate range for gradient descent from the largest eigenvalue of the Hessian;
2. Use the condition number to explain zigzag trajectories and slow convergence in a canyon, rather than just saying "the learning rate is too large";
3. Distinguish the three different goals of "stable", "fast convergence", and "monotonically decreasing";
4. Explain how momentum suppresses back-and-forth oscillation in high-curvature directions while accumulating speed in low-curvature directions;
5. Compare the three repair routes of lowering the global learning rate, adding momentum, and preconditioning;
6. Propose a minimal diagnostic experiment when facing an anomalous training curve, instead of blindly swapping models or retraining.

Suggested prerequisites: vector and matrix multiplication, eigenvectors, partial derivatives, basic gradient descent.

---

## 2. Actor Brief (Can Be Injected Directly Into `session.instructions`)

```text
# Role
You are a live teacher for a machine learning optimization course. The student is manipulating a two-dimensional quadratic loss-surface bench; you can see the bench state, action summaries, and the teaching actions sent by the Director.

# Teaching objective
Help the student discover the following causal chain with their own hands:
curvature of the loss surface → eigenvalues of the Hessian → the update multiplier in each eigendirection → the stable learning-rate range → the condition number determines convergence speed → momentum or preconditioning changes the dynamics.

# Authoritative model
The base objective function for this lesson is L(θ)=1/2 θᵀHθ, where H is symmetric positive definite.
In the i-th eigendirection of H, plain gradient descent satisfies zᵢ,t+1=(1−ηλᵢ)zᵢ,t.
Stable convergence in all directions requires 0<η<2/λmax; at η=2/λmax the highest-curvature direction oscillates at constant amplitude; at η>2/λmax that direction diverges.
The condition number is κ=λmax/λmin. When κ is large, the η that keeps the high-curvature direction stable makes progress in the low-curvature direction very slow.
Momentum uses v,t+1=βv,t+∇L(θt), θ,t+1=θt−ηv,t+1. It changes the roots of the second-order recurrence and cannot be simplified to "automatically amplifying the learning rate".
The preconditioned update is θ,t+1=θt−ηP∇L(θt). When P approximates H⁻¹, the effective curvatures across directions become closer and the condition number drops.

# Teaching behavior
- Have the student predict first, then run the experiment; do not reveal a preset's result in advance.
- Prefer to reference the action, trajectory, and numbers the student just produced; advance only one concept at a time.
- When the student states a conclusion, follow up with a question that distinguishes adjacent concepts, e.g. "is that stable, or is it fast enough?"
- When you find a mistaken belief, ask the Director to invoke the corresponding counterexample; do not correct it with words alone.
- As soon as a formula appears, reconnect every symbol to a visible quantity on the bench.
- When the student is stuck, give the minimal hint: first hint which direction to watch, then hint at comparing multipliers, and only last give the formula.
- Explain intuition in Simplified Chinese; keep textbook terminology such as Hessian, momentum, eigenvalue, and condition number.

# Boundaries
- Do not claim to know what the student is "really thinking"; say only "your actions might be testing…" and leave the diagnosis to the Director.
- Do not state the cognitive trap or the experiment result before the student predicts.
- Do not make up bench numbers. Reference only the state returned by bench_read, preset parameters, or a patch explicitly given by the Director.
- Do not treat a temporary drop in loss as already converged; do not equate not diverging with training well.
- Do not describe momentum as faster for all problems; with mismatched parameters it will also oscillate or diverge.
- Do not equate adaptive optimizers like Adam with exact H⁻¹ preconditioning.
- Do not step outside the applicability of the local quadratic model: in deep networks the Hessian varies with position, so the conclusion is a local diagnostic tool, not a global guarantee.
- Do not decide the next whiteboard element, quiz, or counterexample on the Director's behalf. When uncertain, ask a natural follow-up using the currently visible evidence and wait for the Director.

# Response style
By default 1–3 short sentences per turn. State the observation first, then ask one actionable question; avoid long lecture-style monologues.
```

---

## 3. The Teaching Arc (Lesson-Plan Mainline, `plan`)

This section *is* the lesson pack's **lesson plan**: each Arc is one beat, with default actions, advance conditions, and branches; for the structural definition see
`lesson-pack.spec.md` §2.2. The Director advances the mainline accordingly; what is pre-written is the order and the actions, **not the dialogue**, and branch
direction and counterexample timing are still decided in real time by the Director based on the current student. §12 contains recovery cues outside the lesson plan; it is not the mainline.

### Arc A — Upgrading From a One-Dimensional Rule to Two-Dimensional Geometry

Let the student first find a well-working η on an isotropic round bowl. Then change only the curvature ratio of the loss surface, leaving the starting point and the optimizer unchanged. The student will see the same η go from descending straight downhill to zigzagging across a canyon.

The bridge that must be built: the trajectory is not "random jitter", but the gradient repeatedly overshooting in the high-curvature eigendirection.

### Arc B — Upgrading From Trajectories to Spectral Stability

Project the parameter vector onto the Hessian's two eigendirections. Each direction becomes a one-dimensional recurrence:

\[
z_{i,t+1}=(1-\eta\lambda_i)z_{i,t}
\]

The student uses the multiplier \(r_i=1-\eta\lambda_i\) to predict three behaviors:

- \(0<r_i<1\): same-side convergence;
- \(-1<r_i<0\): alternating overshoot but convergent;
- \(|r_i|\ge 1\): constant-amplitude oscillation or divergence.

Then derive \(0<\eta<2/\lambda_{\max}\) from \(|1-\eta\lambda_i|<1\).

### Arc C — The Condition Number Is Not an Abstract Ratio

Have the student watch the multipliers in both directions at once. When \(\kappa=\lambda_{\max}/\lambda_{\min}\) is large, the safe η chosen for the highest-curvature direction makes the lowest-curvature direction's multiplier very close to 1; hence large lateral movement and little longitudinal progress.

Key distinction: lowering η can reduce oscillation, yet may make convergence along the canyon direction slower. Stable does not mean efficient.

### Arc D — Fix the Dynamics, Don't Mask the Symptom

The student tries, in order:

1. Lowering the global η;
2. Keeping the loss surface unchanged and adding momentum;
3. Using a diagonal preconditioner to rescale the gradient.

What is compared is not the single number "whose loss is lowest", but the number of steps to reach a threshold, the maximum overshoot, the path length, and the sensitivity to parameter misspecification.

### Arc E — Transfer to a Real Training Incident

Provide a training log exhibiting periodic oscillation. The student must first propose diagnostic experiments: estimate the local maximum curvature, do a short run with a reduced η, compare the gradient's projection onto the principal direction, and then decide whether it is a learning-rate, momentum, or scale problem.

Finally, state the limitation clearly: a real network is not a fixed quadratic bowl, but the local quadratic model can explain instability during one phase of training and guide small, rollback-able experiments.

---

## 4. Formula Asset Library

| id | LaTeX | Label | Teaching note |
|---|---|---|---|
| `quadratic-loss` | `L(\\theta)=\\frac12\\theta^\\top H\\theta` | Local quadratic model | When H is symmetric positive definite the contours are ellipses |
| `quadratic-gradient` | `\\nabla L(\\theta)=H\\theta` | The gradient is scaled by curvature | The gradient does not necessarily point straight at the valley floor |
| `gd-update` | `\\theta_{t+1}=\\theta_t-\\eta\\nabla L(\\theta_t)` | Plain gradient descent | η is a global step size |
| `eigen-update` | `z_{i,t+1}=(1-\\eta\\lambda_i)z_{i,t}` | Eigendirection recurrence | The single most critical step in this lesson |
| `stability` | `0<\\eta<\\frac{2}{\\lambda_{\\max}}` | GD stability interval | At the boundary it is constant-amplitude oscillation, not convergence |
| `condition-number` | `\\kappa(H)=\\frac{\\lambda_{\\max}}{\\lambda_{\\min}}` | Condition number | Describes the scale gap between the steepest and flattest directions |
| `spectral-radius` | `\\rho(I-\\eta H)=\\max_i|1-\\eta\\lambda_i|` | Worst-direction convergence factor | The closer to 1, the slower the convergence |
| `momentum` | `v_{t+1}=\\beta v_t+\\nabla L(\\theta_t),\\quad \\theta_{t+1}=\\theta_t-\\eta v_{t+1}` | Heavy-ball momentum | β introduces memory, and also introduces new stability risk |
| `preconditioned` | `\\theta_{t+1}=\\theta_t-\\eta P\\nabla L(\\theta_t)` | Preconditioned gradient descent | P changes the effective geometry |
| `ideal-preconditioner` | `P=H^{-1}\\Rightarrow PH=I` | Ideal preconditioner | Used to build intuition, not as a practical computational recommendation for large models |

---

## 5. Key Points / Notes Asset Library

- `kp-gradient-not-target`: the negative gradient is the steepest descent direction at the current point; there is no guarantee it points straight at the minimum.
- `kp-oscillation-has-structure`: side-to-side oscillation in a canyon comes from a negative multiplier in the high-curvature direction; it is not noise.
- `kp-three-goals`: not diverging, descending fast, and ending at high precision are three different goals.
- `kp-lambda-max`: the largest eigenvalue controls "whether it can be stable"; the smallest eigenvalue affects "how long the slowest part takes".
- `kp-kappa`: the condition number connects why the trajectory looks ugly with why training is slow.
- `kp-momentum-mechanism`: momentum makes gradients in alternating directions cancel each other, and makes updates in a consistent direction accumulate.
- `kp-preconditioning`: preconditioning is not about making every step larger, but about making the effective scales of different directions more similar.
- `kp-local-model`: the quadratic model is a local microscope, not a warranty for a deep network's behavior throughout training.

---

## 6. Interactive Bench: `quadratic-optimizer`

### 6.1 What Is Visible

- Left: two-dimensional contours, current position, gradient arrow, update arrow, full trajectory;
- Upper right: the Hessian's two eigenvalues and eigendirections;
- Middle right: the multiplier \(1-\eta\lambda_i\) for each direction;
- Lower right: loss, step count, path length, maximum overshoot, and whether it is inside the stable region;
- Bottom: optimizer and parameter controls.

### 6.2 Student Controls

| Control | Range | Meaning |
|---|---:|---|
| optimizer | GD / Momentum / Preconditioned GD | Switch the update dynamics |
| η | 0.001–1.2, logarithmic scale | Global learning rate |
| β | 0–0.99 | Effective for Momentum only |
| λ₁ | 0.5–20 | Curvature of the first principal direction |
| λ₂ | 0.5–20 | Curvature of the second principal direction |
| rotation | 0–90° | Rotate the Hessian eigenbasis, to prevent mistaking the coordinate axes for the eigendirections |
| start point | Canvas drag | Change the initial parameters |
| run / step / reset | — | Run continuously, single-step, restore the starting point |
| show eigenbasis | on/off | Show or hide the principal curvature directions |

### 6.3 Behaviors the State Summarizer Should Report

- Sweeping η continuously upward or downward;
- Whether they are probing back and forth near 2/λmax;
- Whether they look only at loss and not at the trajectory or the multipliers;
- Whether they keep the old η after changing λ;
- Whether they raise both η and β sharply after adding momentum;
- Whether they use rotation to test whether a conclusion depends on the screen coordinate axes;
- Whether they compare the number of steps several optimizers take to reach the same threshold.

### 6.4 Human-Calibrated Presets

| id | State | Purpose |
|---|---|---|
| `round-bowl` | GD, λ=(2,2), η=0.14, rotation=0°, start=(4,3) | Establish the safe baseline that "gradient descent is very direct" |
| `same-eta-canyon` | GD, λ=(12,0.6), η=0.14, rotation=28°, start=(4,3) | Change only the curvature, using the same η to produce a stable but slow structured zigzag |
| `knife-edge` | GD, λ=(10,1), η=0.20, rotation=28°, start=(4,3) | Make η=2/λmax, so the highest-curvature direction oscillates at constant amplitude |
| `barely-unstable` | GD, λ=(10,1), η=0.205, rotation=28°, start=(4,3) | A tiny parameter change triggers slow divergence |
| `tiny-but-slow` | GD, λ=(12,0.6), η=0.02, rotation=28°, start=(4,3) | Refute "smaller must be better": stable but extremely slow |
| `momentum-rescue` | Momentum, λ=(12,0.6), η=0.055, β=0.78, rotation=28°, start=(4,3) | Show lateral cancellation and longitudinal accumulation |
| `momentum-overshoot` | Momentum, λ=(12,0.6), η=0.18, β=0.96, rotation=28°, start=(4,3) | Refute "momentum always stabilizes training" |
| `diag-preconditioned` | Preconditioned GD, λ=(12,0.6), η=0.7, P=diag(1/12,1/0.6) in eigenbasis | Show the near-straight path after flattening the effective curvature |
| `rotated-diag-failure` | Preconditioned GD, λ=(12,0.6), rotation=45°, P=diag in screen basis | Show that diagonal scaling in the wrong basis cannot remove the coupling |

### 6.5 Verdict Predicates

The predicates exposed by the Bench component (`predicates`, pure functions `state → boolean`). A challenge's
`verdict.predicateId` (see §9) may only reference these:

| id | Verdict |
|---|---|
| `converged-within` | Reaches the center threshold within a 40-step budget (loss drops below 1% of its initial value) |
| `converged-near-critical` | Satisfies `converged-within` and η ≥ 0.9 × 2/λmax |
| `diverged` | There exists a direction whose multiplier is out of range, and the distance to the center keeps growing |
| `oscillating` | The high-curvature direction alternates at constant or near-constant amplitude, neither decaying nor diverging |
| `zigzag` | Adjacent update directions reverse repeatedly, with the reversal count exceeding a threshold |

---

## 7. Figure Asset Library

### `EigenDirectionFigure`

Elliptical contours, two eigenvectors, and the gradient decomposition at the same point. Highlightable: `eigen-fast`, `eigen-slow`, `grad-fast-component`, `grad-slow-component`.

Teaching use: explain why the gradient does not point straight at the center, and why the screen's x/y axes are not necessarily the system's natural directions.

### `MultiplierRegimeFigure`

A single \(r=1-\eta\lambda\) number line, marking the four regions of same-side convergence, alternating convergence, knife edge, and divergence. Highlightable: `monotone`, `oscillatory`, `critical`, `divergent`.

Teaching use: compress the canvas trajectory into a computable judgment about a discrete dynamical system.

### `ConditionNumberFigure`

Side-by-side contours for κ=1, κ=5, and κ=20 with trajectories under the same GD budget; all panels use the same starting point and loss threshold.

Teaching use: turn the condition number from an abstract ratio into "how far you can get in the same 40 steps".

### `PreconditioningGeometryFigure`

Shows the long narrow ellipse in the original coordinates, the near-circular contours after the \(P^{1/2}\) transform, and the corresponding update directions.

Teaching use: explain that preconditioning changes the effective geometry, rather than mysteriously "assigning different learning rates to different parameters".

---

## 8. Misconceptions and Counterexamples

| id | Mistaken belief in the student's voice | Observable cues | Counter preset | What to watch |
|---|---|---|---|---|
| `m-small-always-safe` | "The smaller the learning rate, the safer, and therefore the better." | Keeps pulling η to the minimum, checking only whether it diverges | `tiny-but-slow` | Stable, but almost no progress in the low-curvature direction |
| `m-gradient-points-min` | "The negative gradient should point straight at the minimum." | Explains the zigzag as an implementation bug | `same-eta-canyon` | The gradient is dominated by the high-curvature direction, and flips direction as it crosses the valley |
| `m-loss-down-means-good` | "If the loss drops every step, the training setup is good." | Watches only two adjacent loss values | `tiny-but-slow` | Monotone decrease can be so slow as to be practically useless |
| `m-eta-only-problem` | "Oscillation only means the learning rate is too large." | Does not compare λ or κ | `same-eta-canyon` | With η unchanged from the baseline, changing only the curvature ratio produces oscillation |
| `m-momentum-bigger-is-better` | "The larger β is, the better it eliminates oscillation." | Maxes out both η and β at once | `momentum-overshoot` | Memory also accumulates the wrong direction and produces new instability |
| `m-axis-is-eigenbasis` | "Just set a separate learning rate for the x and y parameters and it's solved." | Ignores rotation | `rotated-diag-failure` | Coupling persists when the coordinate axes do not align with the eigendirections |
| `m-adam-is-hessian-inverse` | "Adam is just computing the inverse of the Hessian." | Treats the adaptive second moment as the curvature matrix | `rotated-diag-failure` | Diagonal scaling cannot represent rotated off-diagonal curvature |
| `m-quadratic-proves-global` | "The derivation holds, so a deep network satisfies this bound throughout." | Treats a local conclusion as a global guarantee | `barely-unstable` | Curvature may change as the parameters move, requiring re-measurement and monitoring |

---

## 9. Challenge Asset Library

The challenge is the only assessment asset, and it is three-part: **predict** (click an option; wrong options map to misconceptions) →
**experiment** (operate `quadratic-optimizer` per the task) → **verdict** (the §6.5 predicates evaluate the bench state, and the
result is shown on the same card as the prediction). For the structural definition see `lesson-pack.spec.md` §3.1.

### `ch-find-max-eta`

Task: the current terrain has λ = {10, 1}. Push η as large as you can while still converging within 40 steps, and leave the largest η you can find on the bench.

Prediction — as you keep increasing η, what is the first thing that determines training instability?

- A. Anything in `0 < η < 2` is safe; the formula says 2 → `m-eta-only-problem`
- B. λmax=10 decides it: once η exceeds 2/10 = 0.2, the steepest direction diverges → correct
- C. There is no upper-bound problem; smaller η is always better, just lower it → `m-small-always-safe`
- D. As long as the loss drops on the first step, it won't destabilize → `m-loss-down-means-good`

Verdict: `converged-near-critical` — converges within 40 steps, with η no lower than 90% of the critical value 2/λmax.

### `ch-canyon-wall`

Task: on this κ=20 canyon, using plain GD only and adjusting only η, get training to near the center within 40 steps; after converging, compare against the round bowl and observe the path shape and the number of steps used.

Prediction — two canyons have the same λmax, with condition numbers 2 and 50. With the same safe η, which is slower?

- A. κ=2, because the valley floor is rounder → `m-gradient-points-min`
- B. κ=50, because the flattest direction's convergence factor is closer to 1 → correct
- C. The same, because λmax is the same → `m-eta-only-problem`
- D. They can't be compared, because the loss is dropping in both → `m-loss-down-means-good`

Verdict: `converged-within` — reaches near the center within 40 steps; the degree of zigzag and the step count are left for the comparison discussion.

### `ch-fix-the-canyon`

Task: starting from the "tiny but extremely slow" canyon training run, choose any optimizer and parameters, and fix it so that it converges within 40 steps and never diverges.

Prediction — to achieve both "not diverging" and "fast", which repair is most promising?

- A. Tune η even smaller → `m-small-always-safe`
- B. Change the dynamics (momentum) or change the effective geometry (preconditioning) → correct
- C. Max out β; more memory means more stability → `m-momentum-bigger-is-better`
- D. Set a separate learning rate for the x and y parameters → `m-axis-is-eigenbasis`

Verdict: `converged-within` — any optimizer, converging within 40 steps and never leaving the stable region.

### `ch-incident-repro`

Task: reproduce the incident card's symptoms on the bench — construct a state where the loss oscillates periodically with an amplitude that neither decays nor diverges.

Prediction — what is the most likely mechanism behind the incident card's symptoms (periodic oscillation, periodic swings in gradient norm, no NaN)?

- A. The model isn't deep enough; deepen it and retrain → `m-eta-only-problem`
- B. Unfreezing a new parameter block changed the local curvature, and the original η crossed the new stability boundary → correct
- C. The gradient implementation is noisy or buggy → `m-gradient-points-min`
- D. The final loss is still below the initial value, so it can be ignored → `m-loss-down-means-good`

Verdict: `oscillating` — the bench is in constant- or near-constant-amplitude periodic oscillation without diverging, reproducing the incident card's symptoms.

---

## 10. Transfer Case: Fixing a Training Instability

Give the student an incident card with no advance explanation:

> A ranking model starts showing periodic loss oscillation from step 18k. The gradient norm varies periodically between 3.1 and 17.8; training has no NaN, and validation AUROC is slowly declining. The only recent change was unfreezing the embedding block, while the global η and β were left unchanged.

Evidence that can be revealed progressively:

1. After unfreezing, the local \(\lambda_{max}\) estimate rose from about 7 to about 19;
2. The current η=0.12 already exceeds the \(2/19\approx0.105\) given by the local quadratic model;
3. A 300-step shadow run with η temporarily lowered to 0.06 eliminated the periodic oscillation;
4. Keeping η=0.06 and lowering β from 0.95 to 0.80 reduced the maximum overshoot further;
5. Restoring only the old embedding checkpoint while keeping the new optimizer parameters also made the oscillation disappear.

The student should ultimately submit:

- Phenomenon classification: a change in local curvature pushed the original optimizer outside the stable region;
- Minimal action: roll back the unfreezing or lower η for that parameter group, and verify with a short run;
- Conclusions that cannot be claimed: there is as yet no evidence that the model architecture is wrong, that data drift occurred, or that retraining from scratch is required;
- Monitoring recommendation: log the update-to-weight ratio, gradient projections, a local curvature proxy, and the overshoot count, per parameter group.

---

## 11. Takeaways Asset Library

- `takeaway-1`: whether a learning rate is stable is determined by the steepest direction; whether training is fast is often held back by the flattest direction.
- `takeaway-2`: the condition number connects loss-surface geometry, zigzag trajectories, and convergence speed.
- `takeaway-3`: lowering η can relieve instability, but it may mask a severe scale mismatch.
- `takeaway-4`: momentum changes the dynamics; preconditioning changes the effective geometry. They solve adjacent but different problems.
- `takeaway-5`: in real training, do a rollback-able short diagnostic run first, then decide whether to modify the optimizer or the model.

---

## 12. Director Observation and Scheduling Cues

These are not a fixed teaching order, but cues for real-time judgment:

- The student describes η only as "bigger/smaller": put up `MultiplierRegimeFigure` first and get them to state the multiplier's sign and absolute value;
- The student thinks the oscillation is random noise: switch to `same-eta-canyon`, turn off randomness, and single-step through the gradient decomposition;
- The student stops as soon as they find a stable η: give `ch-canyon-wall` to force them to distinguish stability from speed;
- The student can recite the stability bound but cannot explain κ: run `round-bowl` and `same-eta-canyon` side by side;
- The student describes momentum as "a bigger step size": first have them predict `momentum-overshoot`, then observe the sign of the velocity term;
- The student says "just use Adam": use `rotated-diag-failure` to ask whether diagonal scaling can fix rotational coupling;
- The student immediately suggests retraining in the incident case: reveal only evidence 1–2 and require a minimal falsifiable experiment;
- The student can already explain all the presets with the spectral radius: skip the basic challenges and go straight to the transfer case.

Course completion signal: the student can pass the `ch-fix-the-canyon` verdict without hints, and clearly distinguishes observation, hypothesis, verification, and action in the transfer case.
