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
  transcript: "The multiplier is negative 2.22 and its absolute value is 2.22, so every step switches sides and amplifies the amplitude by 2.22 times. This is not a bug.",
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
    transcript: "Do not call it a bug yet. The result is negative 2.22 with absolute value 2.22, so every step moves to the other side and amplifies by 2.22 times.",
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
    transcript: "The result is negative 2 point 22 with absolute value 2 point 22. It jumps back and forth across the target and is not a program fault.",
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
    transcript: "r is negative 2.22 with absolute value 2.22. Every step switches to the opposite side, and it is not a bug.",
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
