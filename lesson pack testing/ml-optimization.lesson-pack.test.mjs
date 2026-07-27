import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const file = new URL("../lesson pack/ml-optimization.lesson-pack.zh.md", import.meta.url);
const lesson = await readFile(file, "utf8");

for (const heading of [
  "## 1. 学习成果",
  "## 2. Actor brief",
  "## 3. 教学弧线",
  "## 4. 公式素材库",
  "## 6. 交互实验台",
  "## 8. Misconceptions 与反例",
  "## 9. 挑战素材库",
  "## 10. 迁移案例",
  "## 12. Director 观察与调度提示",
]) {
  assert.ok(lesson.includes(heading), `missing required section: ${heading}`);
}

for (const phrase of [
  "0<η<2/λmax",
  "条件数 κ=λmax/λmin",
  "不能简化成“自动放大学习率”",
  "不把 loss 暂时下降当成已经收敛",
  "不把 Adam 等自适应优化器等同于精确的 H⁻¹ 预条件",
  "二次模型是局部显微镜",
]) {
  assert.ok(lesson.includes(phrase), `actor brief lost guardrail: ${phrase}`);
}

const formulaIds = [...lesson.matchAll(/^\| `(quadratic-[^`]+|gd-update|eigen-update|stability|condition-number|spectral-radius|momentum|preconditioned|ideal-preconditioner)` \|/gm)].map((m) => m[1]);
assert.equal(new Set(formulaIds).size, 10, "expected ten unique formula assets");

const presetSection = lesson.slice(
  lesson.indexOf("### 6.4 人工校准 presets"),
  lesson.indexOf("### 6.5 判定谓词"),
);
const presetIds = [...presetSection.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]);
assert.equal(new Set(presetIds).size, 9, "expected nine unique bench presets");

const misconceptionSection = lesson.slice(
  lesson.indexOf("## 8. Misconceptions 与反例"),
  lesson.indexOf("## 9. 挑战素材库"),
);
const misconceptionRows = [...misconceptionSection.matchAll(/^\| `(m-[^`]+)` \|.*?\| `([^`]+)` \|/gm)];
const misconceptionIds = new Set(misconceptionRows.map((m) => m[1]));
assert.equal(misconceptionIds.size, 8, "expected eight unique misconceptions");
for (const [, misconceptionId, presetId] of misconceptionRows) {
  assert.ok(presetIds.includes(presetId), `${misconceptionId} references missing preset ${presetId}`);
}

// §6.5 判定谓词表：challenge 的判定只能引用这里的谓词
const predicateSection = lesson.slice(
  lesson.indexOf("### 6.5 判定谓词"),
  lesson.indexOf("## 7. 图示素材库"),
);
const predicateIds = new Set([...predicateSection.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]));
assert.ok(predicateIds.size >= 5, "expected at least five bench predicates");

// §9 挑战素材库：三段式（任务 / 预测 / 判定），预测恰好一个正确选项，
// 错误选项映射存在的误概念，判定引用 §6.5 中的谓词
const challengeSection = lesson.slice(
  lesson.indexOf("## 9. 挑战素材库"),
  lesson.indexOf("## 10. 迁移案例"),
);
const challenges = challengeSection.split(/^### /m).slice(1);
const challengeIdsFound = challenges.map((c) => c.match(/^`([^`]+)`/)?.[1] ?? "unknown");
assert.deepEqual(
  challengeIdsFound,
  ["ch-find-max-eta", "ch-canyon-wall", "ch-fix-the-canyon", "ch-incident-repro"],
  "expected the four three-phase challenges",
);
for (const challenge of challenges) {
  const challengeId = challenge.match(/^`([^`]+)`/)?.[1] ?? "unknown";
  assert.ok(/^任务：/m.test(challenge), `${challengeId} must state a bench task`);
  assert.ok(/^预测——/m.test(challenge), `${challengeId} must have a prediction stem`);
  const correct = (challenge.match(/→ 正确/g) ?? []).length;
  const mapped = [...challenge.matchAll(/→ `(m-[^`]+)`/g)].map((m) => m[1]);
  assert.equal(correct, 1, `${challengeId} must have exactly one correct prediction option`);
  assert.ok(mapped.length >= 3, `${challengeId} must map every wrong option to a misconception`);
  for (const misconceptionId of mapped) {
    assert.ok(misconceptionIds.has(misconceptionId), `${challengeId} references missing ${misconceptionId}`);
  }
  const verdictPredicate = challenge.match(/^判定：`([^`]+)`/m)?.[1];
  assert.ok(verdictPredicate, `${challengeId} must declare a verdict predicate`);
  assert.ok(predicateIds.has(verdictPredicate), `${challengeId} verdict predicate ${verdictPredicate} not in §6.5`);
}

// Numerical teaching claims used by the presets.
const multiplier = (eta, lambda) => 1 - eta * lambda;
assert.ok(Math.abs(multiplier(0.14, 12)) < 1, "same-eta-canyon must remain stable");
assert.ok(multiplier(0.14, 12) < 0, "same-eta-canyon must oscillate across the steep direction");
assert.equal(multiplier(0.2, 10), -1, "knife-edge must have equal-amplitude oscillation");
assert.ok(Math.abs(multiplier(0.205, 10)) > 1, "barely-unstable must actually diverge");
assert.ok(multiplier(0.02, 0.6) > 0.98, "tiny-but-slow must be visibly slow in the flat direction");

console.log("advanced ML lesson-pack contract: ok");
