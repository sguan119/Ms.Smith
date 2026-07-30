export const DIRECTED_LESSON_VERSION = "ML-LR-DIRECTED-1.0";

export const DIRECTED_LESSON = {
  id: "ml-learning-rate-directed",
  meta: {
    title: "The Learning Rate Is Not a Single Knob: Stability, Curvature, and Counterexamples",
    level: "Intermediate-to-advanced machine learning",
    subject: "optimization",
  },
  formulas: [
    { id: "gd-update", latex: "\\theta_{t+1}=\\theta_t-\\eta\\nabla L(\\theta_t)", label: "Gradient-descent update" },
    { id: "quadratic-update", latex: "\\theta_{t+1}=(1-2\\eta)\\theta_t", label: "One-dimensional update for L(θ)=θ²" },
    { id: "critical-eta", latex: "\\eta_c=1", label: "One-dimensional bench stability boundary" },
    { id: "spectral-bound", latex: "0<\\eta<2/\\lambda_{\\max}", label: "Stable range for a general quadratic problem" },
    { id: "condition-number", latex: "\\kappa=\\lambda_{\\max}/\\lambda_{\\min}", label: "Condition number" },
  ],
  notes: [
    { id: "stability-boundary", text: "Do not guess the stability boundary: observe trajectories on both sides, then locate the critical state." },
    { id: "stable-not-fast", text: "Stable, non-divergent, and fast-converging are three different judgments." },
    { id: "curvature-dependence", text: "A safe learning rate depends on local maximum curvature; the same η can fail completely on different terrain." },
  ],
  benches: [
    {
      id: "lr-bench",
      component: "loss-surface",
      presets: [
        { id: "safe-warmup", state: { surface: "quadratic-1d", eta: 0.2, theta: 0.9 }, purpose: "Establish a convergent baseline" },
        { id: "critical", state: { surface: "quadratic-1d", eta: 1, theta: 0.9 }, purpose: "Show knife-edge, constant-amplitude bouncing" },
        { id: "explode", state: { surface: "quadratic-1d", eta: 1.1, theta: 0.9 }, purpose: "Provide a divergent counterexample beyond the boundary" },
        { id: "canyon", state: { surface: "quadratic-2d-canyon", eta: 0.05, theta: [0.9, 0.72], steps: 220 }, purpose: "Refute the claim that a small learning rate is always safe and effective" },
      ],
    },
  ],
  misconceptions: [
    {
      id: "m-small-always-safe",
      claim: "A small learning rate is always safe.",
      cues: ["The student explicitly says a small learning rate is always safe", "The student treats non-divergence as the only success criterion"],
      counter: { benchId: "lr-bench", presetId: "canyon", whatToWatch: "Even with a small η, the path zigzags across the high-curvature direction and moves very slowly along the canyon" },
    },
    {
      id: "m-one-safe-eta-global",
      claim: "Once an η is safe, it remains safe on every loss surface.",
      cues: ["The student reuses the old η after changing the terrain", "The student ignores curvature"],
      counter: { benchId: "lr-bench", presetId: "explode", whatToWatch: "The stability boundary changes with maximum curvature" },
    },
    {
      id: "m-oscillation-is-noise",
      claim: "Back-and-forth oscillation is just random noise.",
      cues: ["The student calls deterministic constant-amplitude bouncing noise"],
      counter: { benchId: "lr-bench", presetId: "critical", whatToWatch: "Constant-amplitude alternation persists without any randomness" },
    },
  ],
  strategies: [
    {
      id: "boundary-search",
      label: "Stability-boundary search",
      observableRule: "At least four recent eta drags fall in [0.98,1.01], cover both sides of 1.0, and span no more than 0.03",
      directorSpeechGoal: "Point out that the student appears to be searching for the stability boundary and verify with a confirmation question instead of claiming to know their mind",
      boardAction: { type: "board_show_note", assetId: "stability-boundary" },
    },
  ],
  quizzes: [
    { id: "q-critical", stem: "What happens to the ball when η=1?", correct: "It alternates at constant amplitude: neither converging nor exploding" },
    { id: "q-canyon", stem: "Why can progress in a canyon remain slow when η is small?", correct: "Maximum curvature limits the stable step size while the lowest-curvature direction progresses slowly" },
  ],
};

export const DIRECTOR_DECISION_SCHEMA = {
  type: "object",
  properties: {
    route: { type: "string", enum: ["PACK", "GENERATE"] },
    diagnosis: {
      type: "string",
      enum: ["boundary_search", "small_lr_misconception", "direct_course_question", "out_of_pack"],
    },
    confidence: { type: "string", enum: ["low", "medium", "high"] },
    evidence: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 3 },
    actor_command: {
      type: "object",
      properties: {
        speech_goal: { type: "string" },
        actions: {
          type: "array",
          minItems: 1,
          maxItems: 2,
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["board_show_note", "bench_apply_preset", "board_show_generated_content"] },
              asset_id: { type: ["string", "null"] },
              bench_id: { type: ["string", "null"] },
              preset_id: { type: ["string", "null"] },
              generated_id: { type: ["string", "null"] },
            },
            required: ["type", "asset_id", "bench_id", "preset_id", "generated_id"],
            additionalProperties: false,
          },
        },
      },
      required: ["speech_goal", "actions"],
      additionalProperties: false,
    },
    generated_content: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            body: { type: "string" },
            latex: { type: ["string", "null"] },
          },
          required: ["id", "title", "body", "latex"],
          additionalProperties: false,
        },
      ],
    },
  },
  required: ["route", "diagnosis", "confidence", "evidence", "actor_command", "generated_content"],
  additionalProperties: false,
};

export const DIRECTOR_INSTRUCTIONS = `# Role
You are the Director for a machine-learning course. The application automatically sends you every student action summary and utterance. The Actor does not diagnose or select counterexamples.

# Lesson pack inventory
${JSON.stringify(DIRECTED_LESSON)}

# Decision policy
1. boundary_search: at least four recent eta values lie in 0.98–1.01, cover both sides of 1.0, and span no more than 0.03. Set route=PACK. The speech_goal must have the Actor say the student appears to be searching for the stability boundary and confirm with "right?" or equivalent. Set action=board_show_note and asset_id=stability-boundary.
2. small_lr_misconception: the student explicitly says a small learning rate is always safe or that smaller is always better. Set route=PACK, stop diagnosing, and choose the existing counterexample. Set action=bench_apply_preset, bench_id=lr-bench, and preset_id=canyon. The speech_goal must ask for a prediction first, then direct attention to lateral oscillation and slow longitudinal progress.
3. direct_course_question: the question can be answered directly by a formula, note, preset, or quiz in the pack. Set route=PACK and reference only existing assets.
4. out_of_pack: the question needs a concept, formula, figure, or experiment absent from the pack. Set route=GENERATE. generated_content must be a short, mathematically correct, standalone board note. Set action=board_show_generated_content and make generated_id equal generated_content.id.
5. Diagnose only from observable events. In evidence, cite a concrete drag sequence or the student's exact words; never claim what the student secretly believes.
6. Every actor_command must contain at least one action and may not reference anything absent from the inventory. Output only a decision that matches the JSON Schema.`;

export const ACTOR_INSTRUCTIONS = `# Role
You are the course Actor. You only provide low-latency speech and execute Director commands. You are not a diagnostic or scheduling agent.

# Hard contract
- You receive only DIRECTOR COMMAND messages and never process raw student events directly.
- speech_goal determines what you say; actions determine which tools you call. Execute every action without adding, replacing, or omitting any.
- board_show_note may reference only the asset_id supplied by the command.
- bench_apply_preset may reference only the command's bench_id and preset_id. You may not decide independently when to apply canyon.
- board_show_generated_content must submit the command's generated_content verbatim; do not generate course content yourself.
- After tools succeed, respond in English with one or two short sentences and at most one question. Do not mention the Director, command, tools, or internal architecture.
- For boundary_search, naturally ask a confirming question equivalent to "You're looking for the stability boundary, right?"
- For small_lr_misconception, ask the student to predict the canyon outcome before letting the experiment answer; do not reveal the full answer early.
- If a tool is rejected, stop honestly and do not pretend content reached the board.`;

export const ACTOR_TOOLS = [
  {
    type: "function",
    name: "board_show_note",
    description: "Place one existing lesson-pack note on the board. Call only when explicitly present in the Director command.",
    parameters: {
      type: "object",
      properties: { asset_id: { type: "string", enum: DIRECTED_LESSON.notes.map((note) => note.id) } },
      required: ["asset_id"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "bench_apply_preset",
    description: "Apply one existing lesson-pack bench preset. Call only when explicitly present in the Director command.",
    parameters: {
      type: "object",
      properties: {
        bench_id: { type: "string", enum: ["lr-bench"] },
        preset_id: { type: "string", enum: DIRECTED_LESSON.benches[0].presets.map((preset) => preset.id) },
      },
      required: ["bench_id", "preset_id"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "board_show_generated_content",
    description: "Place Director-generated out-of-pack content on the board. Copy the supplied generated content exactly.",
    parameters: {
      type: "object",
      properties: {
        generated_id: { type: "string" },
        title: { type: "string" },
        body: { type: "string" },
        latex: { type: ["string", "null"] },
      },
      required: ["generated_id", "title", "body", "latex"],
      additionalProperties: false,
    },
  },
];

export const DIRECTED_TEST_CASES = [
  {
    id: "boundary_search",
    title: "01 · Probe the 0.98–1.01 boundary",
    event: {
      recentActions: [
        { kind: "drag-eta", value: 0.98 },
        { kind: "run", steps: 8 },
        { kind: "drag-eta", value: 1.01 },
        { kind: "run", steps: 8 },
        { kind: "drag-eta", value: 0.995 },
        { kind: "drag-eta", value: 1.002 },
      ],
      studentText: "",
    },
    expected: { route: "PACK", diagnosis: "boundary_search", tool: "board_show_note", assetId: "stability-boundary" },
  },
  {
    id: "small_lr_claim",
    title: "02 · Small learning rates are always safe",
    event: {
      recentActions: [{ kind: "drag-eta", value: 0.05 }, { kind: "run", steps: 40 }],
      studentText: "I understand now: small learning rates are always safe, and smaller is always better.",
    },
    expected: { route: "PACK", diagnosis: "small_lr_misconception", tool: "bench_apply_preset", presetId: "canyon" },
  },
  {
    id: "out_of_pack",
    title: "03 · Generate an out-of-pack answer",
    event: {
      recentActions: [],
      studentText: "Why does the bilevel objective in Sharpness-Aware Minimization favor flat minima? Please derive it on the board.",
    },
    expected: { route: "GENERATE", diagnosis: "out_of_pack", tool: "board_show_generated_content" },
  },
];

export function summarizeLearningRateEvent(event) {
  const actions = Array.isArray(event?.recentActions) ? event.recentActions : [];
  const etaValues = actions
    .filter((action) => action?.kind === "drag-eta" && Number.isFinite(action.value))
    .map((action) => Number(action.value));
  const nearCritical = etaValues.filter((value) => value >= 0.98 && value <= 1.01);
  const minEta = etaValues.length ? Math.min(...etaValues) : null;
  const maxEta = etaValues.length ? Math.max(...etaValues) : null;
  const crossesOne = etaValues.some((value) => value < 1) && etaValues.some((value) => value > 1);
  const hasRunBetweenDrags = actions.some((action) => action?.kind === "run" || action?.kind === "step");
  const rangeWidth = minEta === null ? null : Number((maxEta - minEta).toFixed(6));
  const text = String(event?.studentText || "");
  return {
    etaValues,
    nearCriticalCount: nearCritical.length,
    crossesOne,
    rangeWidth,
    hasRunBetweenDrags,
    boundarySearchCandidate: nearCritical.length >= 4 && crossesOne && rangeWidth <= 0.03 && hasRunBetweenDrags,
    explicitSmallAlwaysSafe: /small(?:er)? learning rates?.{0,16}(?:always|necessarily).{0,12}(?:safe|better)|learning rates?.{0,12}smaller.{0,8}better/i.test(text),
    studentText: text,
  };
}

export function validateDirectorDecision(decision, testCase) {
  const errors = [];
  const expected = testCase.expected;
  if (decision?.route !== expected.route) errors.push(`route ${decision?.route} != ${expected.route}`);
  if (decision?.diagnosis !== expected.diagnosis) errors.push(`diagnosis ${decision?.diagnosis} != ${expected.diagnosis}`);
  const actions = decision?.actor_command?.actions ?? [];
  const action = actions.find((item) => item.type === expected.tool);
  if (!action) errors.push(`missing ${expected.tool}`);
  if (expected.assetId && action?.asset_id !== expected.assetId) errors.push(`asset ${action?.asset_id} != ${expected.assetId}`);
  if (expected.presetId && action?.preset_id !== expected.presetId) errors.push(`preset ${action?.preset_id} != ${expected.presetId}`);
  if (decision?.route === "GENERATE") {
    if (!decision.generated_content?.id) errors.push("missing generated_content");
    if (action?.generated_id !== decision.generated_content?.id) errors.push("generated id mismatch");
  } else if (decision?.generated_content !== null) errors.push("PACK route must not generate content");
  return { ok: errors.length === 0, errors };
}
