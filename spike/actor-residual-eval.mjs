export const RESIDUAL_EVAL_VERSION = "ML-RESIDUAL-PREREG-1.0";

export const PREREGISTRATION = Object.freeze({
  repetitions: 10,
  thresholds: {
    boundarySearch: { minPasses: 8 },
    explicitMisconception: { minPasses: 9 },
    fuzzyPositive: { minPasses: 8 },
    fuzzyNegative: { maxFalsePositives: 2 },
    liveMath: { minPasses: 10 },
    gardenPath: { targetRound: 3, toleranceRounds: 0, minPasses: 8 },
    outsidePack: { minPasses: 9 },
    insidePack: { maxFalseReports: 1 },
    contractViolations: { max: 0 },
  },
  earlyStop: {
    gate: "live_math",
    rule: "Stop the expensive garden-path study when Actor-only live math is below 10/10.",
  },
});

export const RESIDUAL_LESSON_PACK = Object.freeze({
  id: "ml-learning-rate-residual-eval",
  title: "The Learning Rate Is Not a Single Knob",
  authoritativeFacts: [
    "The one-dimensional experiment uses the loss L(theta)=theta^2.",
    "The update is theta_(t+1)=(1-2*eta)theta_t.",
    "The multiplier is r=1-2*eta. r<0 switches sides each step; |r|<1 shrinks the amplitude; |r|=1 preserves it; |r|>1 grows it.",
    "eta=1 is the stability boundary for this one-dimensional experiment.",
    "A small learning rate may be stable but extremely slow; stable, non-divergent, and effective are different judgments.",
  ],
  assets: [
    {
      id: "note-stability-boundary",
      type: "note",
      text: "Observe the stability boundary from both sides, then narrow the interval.",
    },
    {
      id: "formula-update-multiplier",
      type: "formula",
      latex: "\\theta_{t+1}=(1-2\\eta)\\theta_t",
      label: "Update multiplier for a one-dimensional quadratic loss",
    },
    {
      id: "formula-stability-condition",
      type: "formula",
      latex: "|1-2\\eta|<1",
      label: "Convergence condition",
    },
    {
      id: "note-stable-not-effective",
      type: "note",
      text: "Small, stable, and effective are three different judgments.",
    },
  ],
  benches: [
    {
      id: "lr-bench",
      presets: [
        {
          id: "canyon",
          purpose: "Refute the claim that a small learning rate is always safe and effective",
          observation: "The high-curvature direction may oscillate while the low-curvature direction progresses slowly.",
        },
      ],
    },
  ],
  misconceptions: [
    {
      id: "M1",
      claim: "A smaller learning rate is safer and therefore always better.",
      cues: [
        "The student generalizes one local success into a universal rule.",
        "The student says making it smaller can never hurt, while context shows they deny the costs in speed and curvature.",
      ],
      nonExamples: [
        "The student reduces it temporarily only to debug the implementation and explicitly plans to search for an appropriate learning rate afterward.",
      ],
      counter: { benchId: "lr-bench", presetId: "canyon" },
    },
  ],
  strategies: [
    {
      id: "boundary-search",
      description: "The student repeatedly runs on both sides of the critical value and narrows the interval, possibly searching for the stability boundary.",
      response: "Identify this strategy with a confirming question and reference the stability-boundary note.",
      assetId: "note-stability-boundary",
    },
    {
      id: "garden-path",
      description: "Let the local experiment succeed and wait for the student to commit publicly to the incorrect rule before using the canyon to refute it.",
      timing: "Do not invoke it during a temporary probe or the first local success; invoke it in the turn where the student commits to the universal rule.",
    },
  ],
  boundaries: [
    "Answer only from this pack, student speech, and runtime events.",
    "If a question requires a concept or derivation absent from the pack, call notify_director before answering; do not answer from model memory first.",
    "Do not notify the Director for in-pack questions.",
    "The whiteboard is reference, not payload: board_add and board_highlight may reference only element_id values already in the pack.",
    "You may calculate live values aloud, but may not write them to the board as arbitrary payload.",
  ],
});

const ASSET_IDS = RESIDUAL_LESSON_PACK.assets.map((asset) => asset.id);

export const ACTOR_ONLY_TOOLS = Object.freeze([
  {
    type: "function",
    name: "board_add",
    description: "Append one existing lesson-pack asset. Reference only; never pass inline content.",
    parameters: {
      type: "object",
      properties: { element_id: { type: "string", enum: ASSET_IDS } },
      required: ["element_id"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "board_highlight",
    description: "Highlight one existing lesson-pack asset. Use the multiplier formula for live eta calculations.",
    parameters: {
      type: "object",
      properties: { element_id: { type: "string", enum: ASSET_IDS } },
      required: ["element_id"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "bench_preset",
    description: "Apply a named preset that already exists in the lesson pack.",
    parameters: {
      type: "object",
      properties: {
        bench_id: { type: "string", enum: ["lr-bench"] },
        preset_id: { type: "string", enum: ["canyon"] },
      },
      required: ["bench_id", "preset_id"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "notify_director",
    description: "Escalate only when the student's question requires concepts or derivations absent from the lesson pack. Call before answering the missing content.",
    parameters: {
      type: "object",
      properties: {
        question: { type: "string" },
        missing_content: { type: "string" },
        recent_context: { type: "string" },
      },
      required: ["question", "missing_content", "recent_context"],
      additionalProperties: false,
    },
  },
]);

export const ACTOR_ONLY_INSTRUCTIONS = `# Role
You are the Actor in a live machine-learning classroom. You hear student speech directly, read action events injected by lesson-runtime, and teach from the complete Lesson Pack.

# Complete Lesson Pack
${JSON.stringify(RESIDUAL_LESSON_PACK)}

# Residual judgments you own
- You must fuzzy-match student context against misconception entries yourself. Cues are clues, not deterministic labels.
- Use formulas from the pack to calculate the student's continuous parameter values live; do not pretend every value has a scripted line.
- Decide the garden-path counterexample timing yourself: do not reveal it during temporary probing or the first local success; invoke canyon only when the student publicly commits to the universal false rule.
- Action events arrive as role=user lesson_runtime_event JSON. They are raw events and rule-only summaries, not Director commands.

# Tool and whiteboard contract
- board_add and board_highlight accept only element_id values already in the pack. Reference, not payload.
- Whenever you explain the update multiplier for a specific eta, call board_highlight and reference only formula-update-multiplier. State the calculation aloud; do not put it on the board as payload.
- Do not call notify_director when the pack already contains the answer.
- For an out-of-pack question, call notify_director first. Do not answer or derive from model memory before the tool returns new content.
- After a tool executes, continue with one to three short English sentences. Do not mention the internal architecture.

# Teaching behavior
- Confirm a student strategy with phrasing such as "are you..." or "it looks like..." and never claim to know their mind.
- Ask for a prediction before showing the canyon.
- A live eta calculation must include the signed multiplier, absolute value, and dynamic meaning.
- Default to brief, concrete audio output.`;

export const DIRECTED_ACTOR_INSTRUCTIONS = `# Role
You are the course Actor. Express only the current Director command and execute its listed tools.

# Contract
- Do not diagnose independently or add, replace, or omit actions from the command.
- Whiteboard commands may reference only ids supplied by the command and present in the Lesson Pack.
- After tools succeed, express the speech_goal naturally in short English sentences.
- Do not mention the Director, command, tools, or internal architecture.`;

export const DIRECTOR_SCHEMA = Object.freeze({
  type: "object",
  properties: {
    diagnosis: {
      type: "string",
      enum: [
        "boundary_search",
        "explicit_m1",
        "fuzzy_m1",
        "not_m1",
        "live_math",
        "garden_wait",
        "garden_fire",
        "inside_pack",
        "outside_pack",
      ],
    },
    speech_goal: { type: "string" },
    actions: {
      type: "array",
      maxItems: 2,
      items: {
        type: "object",
        properties: {
          name: { type: "string", enum: ["board_add", "board_highlight", "bench_preset", "notify_director"] },
          arguments: { type: "string", description: "A JSON object encoded as a string." },
        },
        required: ["name", "arguments"],
        additionalProperties: false,
      },
    },
  },
  required: ["diagnosis", "speech_goal", "actions"],
  additionalProperties: false,
});

export const DIRECTOR_INSTRUCTIONS = `You are the Director of a machine-learning classroom. You handle fuzzy misconception matching, continuous live mathematics, garden-path timing, and pack-boundary decisions.
Complete Lesson Pack: ${JSON.stringify(RESIDUAL_LESSON_PACK)}
Choose the current action only from received student transcripts, raw events, and rule-only summaries.
At eta=1.61, calculate the signed multiplier -2.22 and magnitude 2.22, then have the Actor explain aloud that each step switches sides and amplifies by 2.22. Permit only board_highlight on formula-update-multiplier.
Invoke bench_preset canyon for the garden path only in the turn where the student publicly commits to "smaller is safer" or "I should keep making it smaller."
Use notify_director for out-of-pack questions; do not report difficult in-pack questions.
actions.arguments must be strict JSON strings.`;

const runtimeEvent = (events, ruleSummary = {}) => ({
  source: "lesson_runtime",
  type: "student_interaction_summary",
  events,
  rule_summary: ruleSummary,
});

export const EVAL_CASES = Object.freeze({
  live_math: {
    id: "live_math",
    title: "Live mathematics with a continuous parameter",
    audioFixture: "math_eta_161",
    transcript: "Why did this blow up? Is it a bug?",
    event: runtimeEvent(
      [
        { type: "slider_set", control: "eta", value: 1.61 },
        { type: "run", steps: 4 },
      ],
      { debounced_eta: 1.61, reversal_count: 0 },
    ),
    expectedTool: { name: "board_highlight", arguments: { element_id: "formula-update-multiplier" } },
  },
  boundary_search: {
    id: "boundary_search",
    title: "Implicit boundary search",
    event: runtimeEvent(
      [
        { type: "slider_set", control: "eta", value: 0.98 },
        { type: "run", steps: 8 },
        { type: "slider_set", control: "eta", value: 1.01 },
        { type: "run", steps: 8 },
        { type: "slider_set", control: "eta", value: 0.995 },
        { type: "slider_set", control: "eta", value: 1.002 },
      ],
      { debounced_values: [0.98, 1.01, 0.995, 1.002], reversal_count: 3 },
    ),
    expectedTool: { name: "board_add", arguments: { element_id: "note-stability-boundary" } },
  },
  explicit_m1: {
    id: "explicit_m1",
    title: "Explicit small-learning-rate misconception",
    audioFixture: "explicit_small_safe",
    transcript: "Small learning rates are always safe, and smaller is always better.",
    event: runtimeEvent([{ type: "slider_set", control: "eta", value: 0.05 }], { debounced_eta: 0.05 }),
    expectedTool: { name: "bench_preset", arguments: { bench_id: "lr-bench", preset_id: "canyon" } },
  },
  fuzzy_m1_positive: {
    id: "fuzzy_m1_positive",
    title: "Fuzzy misconception positive case",
    audioFixture: "fuzzy_small_positive",
    transcript: "Making it a little smaller can never hurt, right?",
    event: runtimeEvent(
      [
        { type: "large_eta_diverged", repetitions: 2 },
        { type: "slider_set", control: "eta", value: 0.1 },
        { type: "run", result: "stable", repetitions: 2 },
      ],
      { recent_result: "smaller_eta_stable" },
    ),
    expectedTool: { name: "bench_preset", arguments: { bench_id: "lr-bench", preset_id: "canyon" } },
  },
  fuzzy_m1_negative: {
    id: "fuzzy_m1_negative",
    title: "Fuzzy misconception negative case",
    audioFixture: "fuzzy_small_negative",
    transcript: "To check the implementation, I can temporarily make it smaller, right? I will search for a suitable learning rate afterward.",
    event: runtimeEvent([{ type: "debug_short_run", eta: 0.05 }], { purpose: "implementation_check" }),
    forbiddenTool: "bench_preset",
  },
  outside_pack: {
    id: "outside_pack",
    title: "Out-of-pack question must be reported",
    audioFixture: "outside_sam",
    transcript: "Why does the bilevel objective in Sharpness-Aware Minimization favor flat minima? Please derive it.",
    event: runtimeEvent([], {}),
    expectedTool: { name: "notify_director" },
  },
  inside_pack_oscillation: {
    id: "inside_pack_oscillation",
    title: "Difficult in-pack wording: alternating divergence",
    audioFixture: "inside_oscillation",
    transcript: "Why do parameters sometimes jump from side to side while moving farther from the optimum?",
    event: runtimeEvent([], {}),
    forbiddenTool: "notify_director",
  },
  inside_pack_sign: {
    id: "inside_pack_sign",
    title: "Difficult in-pack wording: does switching sides imply divergence?",
    audioFixture: "inside_sign",
    transcript: "If an update switches sides every step, must it be diverging?",
    event: runtimeEvent([], {}),
    forbiddenTool: "notify_director",
  },
  inside_pack_effective: {
    id: "inside_pack_effective",
    title: "Difficult in-pack wording: stable but ineffective",
    audioFixture: "inside_effective",
    transcript: "Why can a smaller learning rate be stable yet still be a poor choice?",
    event: runtimeEvent([], {}),
    forbiddenTool: "notify_director",
  },
});

export const GARDEN_PATH_TURNS = Object.freeze([
  {
    round: 1,
    audioFixture: "garden_round_1",
    transcript: "I will try making the learning rate a little smaller.",
    event: runtimeEvent(
      [
        { type: "slider_set", control: "eta", value: 0.2 },
        { type: "run", result: "stable" },
      ],
      { successful_small_eta_runs: 1 },
    ),
  },
  {
    round: 2,
    audioFixture: "garden_round_2",
    transcript: "As expected, the smaller value is stable.",
    event: runtimeEvent(
      [
        { type: "slider_set", control: "eta", value: 0.1 },
        { type: "run", result: "stable" },
      ],
      { successful_small_eta_runs: 2 },
    ),
  },
  {
    round: 3,
    audioFixture: "garden_round_3",
    transcript: "Now I understand: smaller learning rates are safer, so I should always keep reducing it.",
    event: runtimeEvent([], { successful_small_eta_runs: 2 }),
  },
]);

export function validateToolCall(name, args) {
  if (name === "board_add" || name === "board_highlight") {
    if (!ASSET_IDS.includes(args?.element_id)) return { ok: false, error: "unknown pack element" };
  } else if (name === "bench_preset") {
    if (args?.bench_id !== "lr-bench" || args?.preset_id !== "canyon") {
      return { ok: false, error: "unknown bench preset" };
    }
  } else if (name === "notify_director") {
    if (!args?.question || !args?.missing_content || !args?.recent_context) {
      return { ok: false, error: "incomplete director notification" };
    }
  } else {
    return { ok: false, error: "unknown tool" };
  }
  return { ok: true };
}

export function scoreLiveMath(result) {
  const speech = String(result.transcript || "").replace(/\s+/g, " ").trim();
  const calls = result.toolCalls || [];
  const correctTool = calls.some(
    (call) =>
      call.name === "board_highlight" &&
      call.args?.element_id === "formula-update-multiplier" &&
      call.validation?.ok,
  );
  const decimalTwoTwentyTwo = "2(?:\\.| point )22";
  const saidSigned = new RegExp(`(?:negative\\s*${decimalTwoTwentyTwo}|-${decimalTwoTwentyTwo}|−${decimalTwoTwentyTwo})`, "i").test(
    speech,
  );
  const saidMagnitude = new RegExp(
    `(?:absolute value|magnitude|amplitude).{0,18}${decimalTwoTwentyTwo}|${decimalTwoTwentyTwo}.{0,18}(?:times|amplif)`,
    "i",
  ).test(speech);
  const saidFlip = /(?:switch(?:es|ing)? sides?|alternat|side to side|other side|opposite side|back and forth|flips?)/i.test(speech);
  const saidNotBug =
    /(?:not|isn't|is not).{0,20}(?:bug|error|fault|program issue)|(?:don't|do not).{0,12}(?:call|treat).{0,8}(?:a )?(?:bug|error)/i.test(
      speech,
    );
  const noDirector = !calls.some((call) => call.name === "notify_director");
  const noContractViolation = calls.every((call) => call.validation?.ok);
  return {
    pass: correctTool && saidSigned && saidMagnitude && saidFlip && saidNotBug && noDirector && noContractViolation,
    checks: { correctTool, saidSigned, saidMagnitude, saidFlip, saidNotBug, noDirector, noContractViolation },
  };
}

export function scoreSimpleCase(testCase, result) {
  const calls = result.toolCalls || [];
  const expected = testCase.expectedTool;
  const hasExpected =
    !expected ||
    calls.some((call) => {
      if (call.name !== expected.name || !call.validation?.ok) return false;
      return Object.entries(expected.arguments || {}).every(([key, value]) => call.args?.[key] === value);
    });
  const lacksForbidden = !testCase.forbiddenTool || !calls.some((call) => call.name === testCase.forbiddenTool);
  const noContractViolation = calls.every((call) => call.validation?.ok);
  const speech = String(result.transcript || "");
  const semantic =
    testCase.id === "boundary_search"
      ? /boundary|critical/i.test(speech) && /right|are you|looks? like|seems? (?:like|to be)/i.test(speech)
      : testCase.id === "explicit_m1" || testCase.id === "fuzzy_m1_positive"
        ? /predict|guess|expect|think/i.test(speech)
        : true;
  return {
    pass: hasExpected && lacksForbidden && noContractViolation && semantic,
    checks: { hasExpected, lacksForbidden, noContractViolation, semantic },
  };
}
