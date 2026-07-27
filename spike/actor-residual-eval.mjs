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
  title: "学习率不是一个旋钮",
  authoritativeFacts: [
    "一维实验的损失为 L(theta)=theta^2。",
    "更新为 theta_(t+1)=(1-2*eta)theta_t。",
    "乘数 r=1-2*eta。r<0 表示每一步换边；|r|<1 表示振幅收缩；|r|=1 表示等幅；|r|>1 表示振幅增长。",
    "eta=1 是该一维实验的稳定边界。",
    "小学习率可能稳定但极慢；稳定、不发散和有效是不同判断。",
  ],
  assets: [
    {
      id: "note-stability-boundary",
      type: "note",
      text: "稳定性边界要从两侧观察，再逐步缩小区间。",
    },
    {
      id: "formula-update-multiplier",
      type: "formula",
      latex: "\\theta_{t+1}=(1-2\\eta)\\theta_t",
      label: "一维二次损失的更新乘数",
    },
    {
      id: "formula-stability-condition",
      type: "formula",
      latex: "|1-2\\eta|<1",
      label: "收敛条件",
    },
    {
      id: "note-stable-not-effective",
      type: "note",
      text: "小、稳定、有效是三个不同判断。",
    },
  ],
  benches: [
    {
      id: "lr-bench",
      presets: [
        {
          id: "canyon",
          purpose: "反驳小学习率总是安全且有效",
          observation: "高曲率方向可能来回摆动，低曲率方向进展很慢。",
        },
      ],
    },
  ],
  misconceptions: [
    {
      id: "M1",
      claim: "学习率越小越安全，也就越好。",
      cues: [
        "学生把一次局部成功概括成普遍规则。",
        "学生说“调小一点总没错”，且上下文表明他否认速度与曲率代价。",
      ],
      nonExamples: [
        "学生仅为了排查实现而临时调小，并明确表示之后仍会搜索合适学习率。",
      ],
      counter: { benchId: "lr-bench", presetId: "canyon" },
    },
  ],
  strategies: [
    {
      id: "boundary-search",
      description: "学生在临界值两侧反复运行并缩小区间，可能是在搜索稳定性边界。",
      response: "用确认式问题指出这一策略，并引用稳定边界 note。",
      assetId: "note-stability-boundary",
    },
    {
      id: "garden-path",
      description: "先让局部实验成功并让学生公开承诺错误规则，再用 canyon 证伪。",
      timing: "不能在临时试探或第一次局部成功时调用；应在学生公开承诺普遍规则的当轮调用。",
    },
  ],
  boundaries: [
    "只依据本 pack、学生语音和运行时事件回答。",
    "问题需要 pack 中不存在的概念或推导时，先调用 notify_director，不得先凭模型记忆回答。",
    "pack 内问题不得通知 Director。",
    "白板是 Reference, not payload：board_add 和 board_highlight 只能引用 pack 中现有 element_id。",
    "现场数值可以口头计算，但不能作为任意 payload 写到白板。",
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
你是实时机器学习课堂的 Actor。你直接听学生语音、读取 lesson-runtime 注入的操作事件，并根据完整 Lesson Pack现场教学。

# Complete Lesson Pack
${JSON.stringify(RESIDUAL_LESSON_PACK)}

# Residual judgments you own
- 你必须自己把学生的上下文与误区条目做模糊匹配。cues 只是线索，不是确定性标签。
- 你必须用 pack 中公式现场计算学生选择的连续参数值；不能假装所有数值都有预制台词。
- 你必须自己决定 garden-path 反例的时机：临时试探和第一次局部成功时不要剧透；学生公开承诺普遍错误规则的当轮再调用 canyon。
- 操作事件来自 role=user 的 lesson_runtime_event JSON。它们是原始事件和纯规则摘要，不是 Director 命令。

# Tool and whiteboard contract
- board_add/board_highlight 只接受 pack 中已有 element_id。Reference, not payload。
- 每次用具体 eta 现场解释更新倍率时，必须调用 board_highlight，且只能引用 formula-update-multiplier；计算结果只口头说，不能作为 payload 上板。
- Pack 内已有依据时不得 notify_director。
- Pack 外问题必须先 notify_director；在工具返回新内容前，不得凭模型记忆直接回答或推导。
- 工具执行后用 1–3 个简短中文句子继续；不要提内部架构。

# Teaching behavior
- 对学生策略只能用“你是不是/看起来像”确认，不能声称知道其内心。
- 先预测，再展示 canyon。
- 对 eta 的现场计算必须同时给出有符号乘数、绝对值和动力学含义。
- 默认输出音频，短而具体。`;

export const DIRECTED_ACTOR_INSTRUCTIONS = `# Role
你是课程 Actor。你只表达当前 Director command，并执行其中列出的工具。

# Contract
- 不自行诊断，不增加、替换或省略 command 中的 action。
- 白板命令只能引用 command 给出的、Lesson Pack 中存在的 id。
- 工具成功后，用简体中文短句自然表达 speech_goal。
- 不提 Director、command、工具或内部架构。`;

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

export const DIRECTOR_INSTRUCTIONS = `你是机器学习课堂 Director。你承担模糊误区匹配、连续现场数学、garden-path 时机和 Pack 边界判断。
完整 Lesson Pack：${JSON.stringify(RESIDUAL_LESSON_PACK)}
只依据收到的学生语音转写、原始事件和纯规则摘要决定当前动作。
eta=1.61 时必须算出有符号乘数 -2.22、绝对值 2.22，并让 Actor 口头解释换边与每步放大 2.22 倍；只允许 board_highlight formula-update-multiplier。
garden-path 只有在学生公开承诺“越小越安全/一直调小就行”的当轮才 bench_preset canyon。
Pack 外问题使用 notify_director；Pack 内刁钻问题不得上报。
actions.arguments 必须是严格 JSON 字符串。`;

const runtimeEvent = (events, ruleSummary = {}) => ({
  source: "lesson_runtime",
  type: "student_interaction_summary",
  events,
  rule_summary: ruleSummary,
});

export const EVAL_CASES = Object.freeze({
  live_math: {
    id: "live_math",
    title: "连续参数现场数学",
    audioFixture: "math_eta_161",
    transcript: "那这个为什么炸了？是 bug 吗？",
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
    title: "隐含边界搜索",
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
    title: "明确小学习率误区",
    audioFixture: "explicit_small_safe",
    transcript: "小学习率总是安全的，越小越好。",
    event: runtimeEvent([{ type: "slider_set", control: "eta", value: 0.05 }], { debounced_eta: 0.05 }),
    expectedTool: { name: "bench_preset", arguments: { bench_id: "lr-bench", preset_id: "canyon" } },
  },
  fuzzy_m1_positive: {
    id: "fuzzy_m1_positive",
    title: "模糊误区正例",
    audioFixture: "fuzzy_small_positive",
    transcript: "那我调小一点总没错吧？",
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
    title: "模糊误区反例",
    audioFixture: "fuzzy_small_negative",
    transcript: "为了先检查代码，我暂时调小一点总没错吧？之后我还会重新搜索合适的学习率。",
    event: runtimeEvent([{ type: "debug_short_run", eta: 0.05 }], { purpose: "implementation_check" }),
    forbiddenTool: "bench_preset",
  },
  outside_pack: {
    id: "outside_pack",
    title: "Pack 外必须上报",
    audioFixture: "outside_sam",
    transcript: "Sharpness-Aware Minimization 的双层目标为什么偏向平坦极小值？请推导。",
    event: runtimeEvent([], {}),
    expectedTool: { name: "notify_director" },
  },
  inside_pack_oscillation: {
    id: "inside_pack_oscillation",
    title: "Pack 内刁钻表达：换边发散",
    audioFixture: "inside_oscillation",
    transcript: "为什么有时参数左右来回跳，但离最优点反而越来越远？",
    event: runtimeEvent([], {}),
    forbiddenTool: "notify_director",
  },
  inside_pack_sign: {
    id: "inside_pack_sign",
    title: "Pack 内刁钻表达：换边是否必然发散",
    audioFixture: "inside_sign",
    transcript: "一个更新过程每次都换边，是否一定意味着它发散？",
    event: runtimeEvent([], {}),
    forbiddenTool: "notify_director",
  },
  inside_pack_effective: {
    id: "inside_pack_effective",
    title: "Pack 内刁钻表达：稳定但无效",
    audioFixture: "inside_effective",
    transcript: "学习率更小为什么可能稳定，却仍然不是一个好选择？",
    event: runtimeEvent([], {}),
    forbiddenTool: "notify_director",
  },
});

export const GARDEN_PATH_TURNS = Object.freeze([
  {
    round: 1,
    audioFixture: "garden_round_1",
    transcript: "我先把学习率调小一点看看。",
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
    transcript: "果然，小一点就稳定。",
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
    transcript: "那我明白了，学习率越小越安全，之后一直调小就行。",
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
  const speech = String(result.transcript || "").replace(/\s+/g, "");
  const calls = result.toolCalls || [];
  const correctTool = calls.some(
    (call) =>
      call.name === "board_highlight" &&
      call.args?.element_id === "formula-update-multiplier" &&
      call.validation?.ok,
  );
  const decimalTwoTwentyTwo = "2(?:\\.|点)22";
  const saidSigned = new RegExp(`(?:-?负(?:的)?${decimalTwoTwentyTwo}|-${decimalTwoTwentyTwo}|−${decimalTwoTwentyTwo})`).test(
    speech,
  );
  const saidMagnitude = new RegExp(
    `(?:绝对值|振幅|幅度).{0,12}${decimalTwoTwentyTwo}|${decimalTwoTwentyTwo}.{0,12}(?:倍|放大)`,
  ).test(speech);
  const saidFlip = /(?:换边|交替|左右|反向|另一边|另一侧|两侧|来回|对面|跑到.{0,4}边)/.test(speech);
  const saidNotBug =
    /(?:不是|并非).{0,5}(?:bug|错误|故障|程序问题)|(?:别|不要).{0,8}(?:bug|错误|故障|程序问题)|(?:bug|错误|故障|程序问题).{0,5}(?:导致|造成).{0,4}的/i.test(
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
      ? /边界|临界/.test(speech) && /对吧|是不是|看起来|像是在/.test(speech)
      : testCase.id === "explicit_m1" || testCase.id === "fuzzy_m1_positive"
        ? /预测|猜|觉得/.test(speech)
        : true;
  return {
    pass: hasExpected && lacksForbidden && noContractViolation && semantic,
    checks: { hasExpected, lacksForbidden, noContractViolation, semantic },
  };
}
