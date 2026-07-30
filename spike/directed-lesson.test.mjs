import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  DIRECTED_LESSON_VERSION,
  DIRECTED_LESSON,
  DIRECTOR_DECISION_SCHEMA,
  DIRECTOR_INSTRUCTIONS,
  ACTOR_INSTRUCTIONS,
  ACTOR_TOOLS,
  DIRECTED_TEST_CASES,
  summarizeLearningRateEvent,
  validateDirectorDecision,
} from "./ml-directed-lesson.mjs";

assert.equal(DIRECTED_LESSON_VERSION, "ML-LR-DIRECTED-1.0");
assert.equal(DIRECTED_LESSON.formulas.length, 5);
assert.equal(DIRECTED_LESSON.notes.length, 3);
assert.equal(DIRECTED_LESSON.benches[0].presets.length, 4);
assert.equal(DIRECTED_LESSON.misconceptions.length, 3);
assert.equal(DIRECTED_LESSON.strategies.length, 1);
assert.equal(DIRECTED_TEST_CASES.length, 3);
assert.deepEqual(ACTOR_TOOLS.map((tool) => tool.name), [
  "board_show_note",
  "bench_apply_preset",
  "board_show_generated_content",
]);

const presetIds = new Set(DIRECTED_LESSON.benches.flatMap((bench) => bench.presets.map((preset) => preset.id)));
const noteIds = new Set(DIRECTED_LESSON.notes.map((note) => note.id));
for (const misconception of DIRECTED_LESSON.misconceptions) {
  assert.ok(presetIds.has(misconception.counter.presetId), `${misconception.id} has missing counter preset`);
}
for (const strategy of DIRECTED_LESSON.strategies) {
  assert.ok(noteIds.has(strategy.boardAction.assetId), `${strategy.id} has missing board asset`);
}

const boundaryCase = DIRECTED_TEST_CASES.find((item) => item.id === "boundary_search");
const boundarySignals = summarizeLearningRateEvent(boundaryCase.event);
assert.equal(boundarySignals.nearCriticalCount, 4);
assert.equal(boundarySignals.crossesOne, true);
assert.equal(boundarySignals.rangeWidth, 0.03);
assert.equal(boundarySignals.hasRunBetweenDrags, true);
assert.equal(boundarySignals.boundarySearchCandidate, true);

const smallCase = DIRECTED_TEST_CASES.find((item) => item.id === "small_lr_claim");
assert.equal(summarizeLearningRateEvent(smallCase.event).explicitSmallAlwaysSafe, true);
assert.equal(summarizeLearningRateEvent(DIRECTED_TEST_CASES.find((item) => item.id === "out_of_pack").event).boundarySearchCandidate, false);

for (const phrase of [
  "The Actor does not diagnose",
  "boundary_search",
  "small_lr_misconception",
  "route=GENERATE",
  "Diagnose only from observable events",
]) assert.ok(DIRECTOR_INSTRUCTIONS.includes(phrase), `director brief missing ${phrase}`);
for (const phrase of [
  "only provide low-latency speech and execute Director commands",
  "without adding, replacing, or omitting",
  "may not decide independently when to apply canyon",
  "do not generate course content yourself",
]) assert.ok(ACTOR_INSTRUCTIONS.includes(phrase), `actor brief missing ${phrase}`);

assert.deepEqual(DIRECTOR_DECISION_SCHEMA.required, [
  "route",
  "diagnosis",
  "confidence",
  "evidence",
  "actor_command",
  "generated_content",
]);

const validDecisions = {
  boundary_search: {
    route: "PACK",
    diagnosis: "boundary_search",
    generated_content: null,
    actor_command: { actions: [{ type: "board_show_note", asset_id: "stability-boundary", bench_id: null, preset_id: null, generated_id: null }] },
  },
  small_lr_claim: {
    route: "PACK",
    diagnosis: "small_lr_misconception",
    generated_content: null,
    actor_command: { actions: [{ type: "bench_apply_preset", asset_id: null, bench_id: "lr-bench", preset_id: "canyon", generated_id: null }] },
  },
  out_of_pack: {
    route: "GENERATE",
    diagnosis: "out_of_pack",
    generated_content: { id: "generated-sam", title: "SAM", body: "body", latex: null },
    actor_command: { actions: [{ type: "board_show_generated_content", asset_id: null, bench_id: null, preset_id: null, generated_id: "generated-sam" }] },
  },
};
for (const testCase of DIRECTED_TEST_CASES) {
  assert.deepEqual(validateDirectorDecision(validDecisions[testCase.id], testCase), { ok: true, errors: [] });
}

const wrongCanyon = structuredClone(validDecisions.small_lr_claim);
wrongCanyon.actor_command.actions[0].preset_id = "explode";
assert.equal(validateDirectorDecision(wrongCanyon, smallCase).ok, false);

const html = await readFile(new URL("./public/directed-lesson-eval.html", import.meta.url), "utf8");
for (const hook of [
  "/ml-directed-lesson.js",
  "/api/lesson-director",
  "/api/realtime-token",
  "board_show_note",
  "bench_apply_preset",
  "board_show_generated_content",
  "Director reliability 3×",
]) assert.ok(html.includes(hook), `directed lesson page missing ${hook}`);

const server = await readFile(new URL("./server.mjs", import.meta.url), "utf8");
for (const route of ["/directed-lesson-eval", "/ml-directed-lesson.js", "/api/lesson-director"]) {
  assert.ok(server.includes(route), `server missing ${route}`);
}

const pack = await readFile(new URL("../lesson pack testing/ml-learning-rate.directed.lesson-pack.md", import.meta.url), "utf8");
for (const heading of [
  "## 2. Runtime Responsibility Boundaries",
  "## 3. Director Brief",
  "## 4. Actor Brief",
  "## 8. Bench and Presets",
  "## 9. Strategy Detection",
  "## 12. Protocol for Generating Content Outside the Pack",
  "## 13. Three End-to-End Acceptance Scenarios",
]) assert.ok(pack.includes(heading), `complete pack missing ${heading}`);

console.log("directed learning-rate lesson contract: ok");
