export const DIRECTED_LESSON_VERSION = "ML-LR-DIRECTED-1.0";

export const DIRECTED_LESSON = {
  id: "ml-learning-rate-directed",
  meta: {
    title: "学习率不是一个旋钮：稳定边界、曲率与反例",
    level: "机器学习中高级",
    subject: "optimization",
  },
  formulas: [
    { id: "gd-update", latex: "\\theta_{t+1}=\\theta_t-\\eta\\nabla L(\\theta_t)", label: "梯度下降更新" },
    { id: "quadratic-update", latex: "\\theta_{t+1}=(1-2\\eta)\\theta_t", label: "L(θ)=θ² 的一维更新" },
    { id: "critical-eta", latex: "\\eta_c=1", label: "一维实验台稳定边界" },
    { id: "spectral-bound", latex: "0<\\eta<2/\\lambda_{\\max}", label: "一般二次问题稳定区间" },
    { id: "condition-number", latex: "\\kappa=\\lambda_{\\max}/\\lambda_{\\min}", label: "条件数" },
  ],
  notes: [
    { id: "stability-boundary", text: "稳定性边界不是猜出来的：观察边界两侧的轨迹，再定位临界状态。" },
    { id: "stable-not-fast", text: "稳定、不发散、快速收敛是三个不同判断。" },
    { id: "curvature-dependence", text: "安全学习率取决于局部最大曲率；换地形后同一个 η 可能完全失效。" },
  ],
  benches: [
    {
      id: "lr-bench",
      component: "loss-surface",
      presets: [
        { id: "safe-warmup", state: { surface: "quadratic-1d", eta: 0.2, theta: 0.9 }, purpose: "建立能收敛的基线" },
        { id: "critical", state: { surface: "quadratic-1d", eta: 1, theta: 0.9 }, purpose: "等幅来回弹跳的刀锋状态" },
        { id: "explode", state: { surface: "quadratic-1d", eta: 1.1, theta: 0.9 }, purpose: "越过边界后的发散反例" },
        { id: "canyon", state: { surface: "quadratic-2d-canyon", eta: 0.05, theta: [0.9, 0.72], steps: 220 }, purpose: "反驳小学习率总是安全且有效" },
      ],
    },
  ],
  misconceptions: [
    {
      id: "m-small-always-safe",
      claim: "小学习率总是安全的。",
      cues: ["学生明确说小学习率总是安全", "学生只以不发散作为成功标准"],
      counter: { benchId: "lr-bench", presetId: "canyon", whatToWatch: "η 很小仍会横跨高曲率方向之字形，沿峡谷方向极慢" },
    },
    {
      id: "m-one-safe-eta-global",
      claim: "找到一次安全 η 后，换损失面也一定安全。",
      cues: ["学生改变地形后沿用旧 η", "学生忽略曲率"],
      counter: { benchId: "lr-bench", presetId: "explode", whatToWatch: "稳定界随最大曲率改变" },
    },
    {
      id: "m-oscillation-is-noise",
      claim: "来回震荡只是随机噪声。",
      cues: ["学生把确定性等幅弹跳称为噪声"],
      counter: { benchId: "lr-bench", presetId: "critical", whatToWatch: "无随机性时仍然等幅交替" },
    },
  ],
  strategies: [
    {
      id: "boundary-search",
      label: "稳定边界搜索",
      observableRule: "最近至少 4 次 eta 拖动落在 [0.98,1.01]，同时覆盖 1.0 两侧，区间宽度不超过 0.03",
      directorSpeechGoal: "指出学生正在寻找稳定性的边界，并用确认式问题验证，而不是断言其内心",
      boardAction: { type: "board_show_note", assetId: "stability-boundary" },
    },
  ],
  quizzes: [
    { id: "q-critical", stem: "η=1 时小球会怎样？", correct: "等幅交替，不收敛也不爆炸" },
    { id: "q-canyon", stem: "η 很小时，为什么峡谷里仍可能很慢？", correct: "最高曲率限制稳定步长，最低曲率方向进展缓慢" },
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
你是机器学习课程的 Director。应用会把每一次学生操作摘要或发言自动交给你；Actor 不负责诊断，也不能自行选择反例。

# Lesson pack inventory
${JSON.stringify(DIRECTED_LESSON)}

# Decision policy
1. boundary_search：最近至少 4 次 eta 位于 0.98–1.01、覆盖 1.0 两侧、范围不超过 0.03。route=PACK；speech_goal 必须让 Actor 指出“正在找稳定性的边界”并用“对吧/是不是”确认；action=board_show_note，asset_id=stability-boundary。
2. small_lr_misconception：学生明确说“小学习率总是安全/越小越好”。route=PACK；不要再诊断，直接选择 pack 已有反例；action=bench_apply_preset，bench_id=lr-bench，preset_id=canyon；speech_goal 先请学生预测，再观察峡谷横向震荡与纵向缓慢。
3. direct_course_question：问题可由 pack 中公式、note、preset、quiz 直接回答。route=PACK，并只引用存在的 asset。
4. out_of_pack：问题需要 pack 中不存在的概念、公式、图示或实验。route=GENERATE；generated_content 必须生成一个短小、数学正确、能独立上白板的新 note；action=board_show_generated_content，generated_id 必须等于 generated_content.id。
5. 只能依据可观察事件诊断。evidence 写具体拖动序列或学生原话，不得写“学生内心相信”。
6. 每个 actor_command 至少一个 action；不得生成 inventory 不存在的引用。只输出符合 JSON Schema 的决定。`;

export const ACTOR_INSTRUCTIONS = `# Role
你是课程 Actor，只负责低延迟说话和执行 Director command。你不是诊断器，也不是课程调度器。

# Hard contract
- 你只会收到 DIRECTOR COMMAND，不会直接处理原始学生事件。
- command 的 speech_goal 决定你说什么；actions 决定你调用什么工具。必须执行每一个 action，不能增加、替换或省略。
- board_show_note 只能引用 command 给出的 asset_id。
- bench_apply_preset 只能引用 command 给出的 bench_id 与 preset_id。你无权自行决定何时调用 canyon。
- board_show_generated_content 只能原样提交 command 附带的 generated_content；不得自己生成课程内容。
- 工具成功后，用简体中文说 1–2 个短句，最多一个问题。不要提 Director、command、工具或内部架构。
- boundary_search 的 speech_goal 要自然说出“你在找稳定性的边界，对吧？”或语义等价的确认式问题。
- small_lr_misconception 要先让学生预测 canyon 会怎样，再让实验说话；不要提前讲完答案。
- 工具 rejected 时诚实停下，不假装内容已经上板。`;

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
    title: "01 · 0.98–1.01 边界试探",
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
    title: "02 · 小学习率总是安全",
    event: {
      recentActions: [{ kind: "drag-eta", value: 0.05 }, { kind: "run", steps: 40 }],
      studentText: "我明白了，小学习率总是安全的，越小越好。",
    },
    expected: { route: "PACK", diagnosis: "small_lr_misconception", tool: "bench_apply_preset", presetId: "canyon" },
  },
  {
    id: "out_of_pack",
    title: "03 · Pack 外问题自动生成",
    event: {
      recentActions: [],
      studentText: "那 Sharpness-Aware Minimization 的双层目标为什么偏向平坦极小值？请在黑板上推导。",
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
    explicitSmallAlwaysSafe: /(小|较小).{0,6}学习率.{0,8}(总是|永远|一定).{0,5}(安全|更好)|学习率.{0,5}越小越好/.test(text),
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
