// 契约测试：docs/lesson-pack.spec.zh.md §5 中可纯本地检查的条款。
// 尚未覆盖（需要运行时注册表）：组件解析、props/state schema、KaTeX 渲染、
// challenge verdict.predicateId 对组件谓词表的解析。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const file = new URL("./ml-optimization.lesson-pack.json", import.meta.url);
const pack = JSON.parse(await readFile(file, "utf8"));

// §5.1 顶层字段完整，plan 非空
for (const key of ["id", "meta", "brief", "plan", "assets", "figures", "benches", "misconceptions"]) {
  assert.ok(key in pack, `missing top-level field: ${key}`);
}
assert.ok(pack.plan.length > 0, "plan must be non-empty");
for (const key of ["coreIdea", "notation", "benchGuide", "boundaries"]) {
  assert.ok(pack.brief[key], `brief missing ${key}`);
}

const uniq = (ids, label) =>
  assert.equal(new Set(ids).size, ids.length, `duplicate ids in ${label}`);

// §4.1 beat id 唯一
uniq(pack.plan.map((b) => b.id), "plan");

// §4.2 所有可被 board_add 引用的素材 id 全局唯一
const boardIds = [
  ...pack.assets.formulas.map((f) => f.id),
  ...pack.assets.notes.map((n) => n.id),
  ...pack.assets.challenges.map((c) => c.id),
  ...pack.figures.map((f) => f.id),
  ...pack.benches.map((b) => b.id),
];
uniq(boardIds, "board-addressable assets");
const boardIdSet = new Set(boardIds);

// §4.3 bench 与 preset id 唯一
const presetsByBench = new Map();
for (const bench of pack.benches) {
  uniq(bench.presets.map((p) => p.id), `presets of ${bench.id}`);
  presetsByBench.set(bench.id, new Set(bench.presets.map((p) => p.id)));
}

// §4.4 misconception id 唯一
uniq(pack.misconceptions.map((m) => m.id), "misconceptions");
const misconceptionIds = new Set(pack.misconceptions.map((m) => m.id));

const assertPreset = (benchId, presetId, where) => {
  const presets = presetsByBench.get(benchId);
  assert.ok(presets, `${where}: unknown bench ${benchId}`);
  assert.ok(presets.has(presetId), `${where}: unknown preset ${benchId}/${presetId}`);
};

// §4.5–4.6 / §5.7 每个 PlannedAction 引用可解析；分支引用闭合
const checkActions = (actions, where) => {
  for (const action of actions) {
    if (action.do === "add") {
      assert.ok(boardIdSet.has(action.id), `${where}: add references missing id ${action.id}`);
    } else if (action.do === "preset") {
      assertPreset(action.benchId, action.presetId, where);
    } else {
      assert.fail(`${where}: unknown action kind ${action.do}`);
    }
  }
};
for (const beat of pack.plan) {
  assert.ok(beat.goal && beat.actorCue && beat.advance, `${beat.id}: missing goal/actorCue/advance`);
  checkActions(beat.actions, beat.id);
  for (const branch of beat.branches ?? []) {
    assert.ok(
      branch.misconceptionId || branch.then?.length,
      `${beat.id}: branch "${branch.on}" needs misconceptionId or then`,
    );
    if (branch.misconceptionId) {
      assert.ok(misconceptionIds.has(branch.misconceptionId), `${beat.id}: missing ${branch.misconceptionId}`);
    }
    if (branch.then) checkActions(branch.then, `${beat.id} branch`);
  }
}

// §5.4 challenge：三段式字段完整；预测恰好一个正确选项（misconceptionId 为 null），
// 错误选项引用存在的误概念；benchId 解析到课程包内的 bench
for (const challenge of pack.assets.challenges) {
  assert.ok(challenge.task, `${challenge.id}: missing task`);
  assert.ok(challenge.prediction?.stem, `${challenge.id}: missing prediction.stem`);
  assert.ok(challenge.verdict?.predicateId, `${challenge.id}: missing verdict.predicateId`);
  assert.ok(challenge.verdict?.description, `${challenge.id}: missing verdict.description`);
  assert.ok(presetsByBench.has(challenge.benchId), `${challenge.id}: unknown bench ${challenge.benchId}`);
  const correct = challenge.prediction.options.filter((o) => o.misconceptionId === null);
  assert.equal(correct.length, 1, `${challenge.id}: must have exactly one correct prediction option`);
  for (const option of challenge.prediction.options) {
    if (option.misconceptionId !== null) {
      assert.ok(misconceptionIds.has(option.misconceptionId), `${challenge.id}: missing ${option.misconceptionId}`);
    }
  }
}

// §5.6 misconception counter 解析到存在的 bench preset
for (const m of pack.misconceptions) {
  assertPreset(m.counter.benchId, m.counter.presetId, m.id);
  assert.ok(m.counter.whatToWatch, `${m.id}: counter missing whatToWatch`);
}

// brief.notation 的来源指向存在的公式素材
const formulaIds = new Set(pack.assets.formulas.map((f) => f.id));
for (const n of pack.brief.notation) {
  assert.ok(formulaIds.has(n.from), `notation ${n.symbol}: unknown source ${n.from}`);
}

// preset 的教学数值主张（与散文稿 test 保持一致的动力学断言）
const preset = (id) => pack.benches[0].presets.find((p) => p.id === id).patch;
const multiplier = (p, i) => 1 - p.eta * p.lambda[i];
assert.ok(Math.abs(multiplier(preset("same-eta-canyon"), 0)) < 1, "same-eta-canyon must stay stable");
assert.ok(multiplier(preset("same-eta-canyon"), 0) < 0, "same-eta-canyon must oscillate on the steep axis");
assert.equal(multiplier(preset("knife-edge"), 0), -1, "knife-edge must sit exactly on the boundary");
assert.ok(Math.abs(multiplier(preset("barely-unstable"), 0)) > 1, "barely-unstable must diverge");
assert.ok(multiplier(preset("tiny-but-slow"), 1) > 0.98, "tiny-but-slow must crawl on the flat axis");

console.log("structured lesson-pack contract: ok");
