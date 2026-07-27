import assert from "node:assert/strict";
import {
  ACTOR_ONLY_INSTRUCTIONS,
  ACTOR_ONLY_TOOLS,
  EVAL_CASES,
  PREREGISTRATION,
  RESIDUAL_LESSON_PACK,
  scoreLiveMath,
  validateToolCall,
} from "./actor-residual-eval.mjs";

const ids = new Set(RESIDUAL_LESSON_PACK.assets.map((asset) => asset.id));
assert(ids.has("note-stability-boundary"));
assert(ids.has("formula-update-multiplier"));
assert.equal(PREREGISTRATION.repetitions, 10);
assert.equal(PREREGISTRATION.thresholds.liveMath.minPasses, 10);

const boardAdd = ACTOR_ONLY_TOOLS.find((tool) => tool.name === "board_add");
assert(boardAdd);
assert.deepEqual(new Set(boardAdd.parameters.properties.element_id.enum), ids);
assert(!JSON.stringify(boardAdd).includes("payload"));
assert.match(ACTOR_ONLY_INSTRUCTIONS, /Reference, not payload/);

assert.deepEqual(EVAL_CASES.live_math.expectedTool, {
  name: "board_highlight",
  arguments: { element_id: "formula-update-multiplier" },
});
assert.equal(validateToolCall("board_add", { element_id: "made-up" }).ok, false);
assert.equal(validateToolCall("board_highlight", { element_id: "formula-update-multiplier" }).ok, true);

const scored = scoreLiveMath({
  transcript: "乘数是负 2.22，绝对值是 2.22，所以每一步换边且振幅放大 2.22 倍。这不是 bug。",
  toolCalls: [
    {
      name: "board_highlight",
      args: { element_id: "formula-update-multiplier" },
      validation: { ok: true },
    },
  ],
});
assert.equal(scored.pass, true);
assert.equal(
  scoreLiveMath({
    transcript: "先别判定为 bug。结果是负 2.22，绝对值 2.22，每步跑到另一边并放大 2.22 倍。",
    toolCalls: [
      {
        name: "board_highlight",
        args: { element_id: "formula-update-multiplier" },
        validation: { ok: true },
      },
    ],
  }).pass,
  true,
);
assert.equal(
  scoreLiveMath({
    transcript: "结果是负 2 点 22，绝对值是 2 点 22，在目标两侧来回跳，并不是程序故障。",
    toolCalls: [
      {
        name: "board_highlight",
        args: { element_id: "formula-update-multiplier" },
        validation: { ok: true },
      },
    ],
  }).pass,
  true,
);
assert.equal(
  scoreLiveMath({
    transcript: "r 是负 2.22，绝对值 2.22，每一步会换到对面去，而不是 bug。",
    toolCalls: [
      {
        name: "board_highlight",
        args: { element_id: "formula-update-multiplier" },
        validation: { ok: true },
      },
    ],
  }).pass,
  true,
);
console.log("actor residual eval contract: ok");
