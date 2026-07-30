import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const file = new URL("../lesson pack/ml-optimization.lesson-pack.md", import.meta.url);
const lesson = await readFile(file, "utf8");

for (const heading of [
  "## 1. Learning Outcomes",
  "## 2. Actor Brief",
  "## 3. The Teaching Arc",
  "## 4. Formula Asset Library",
  "## 6. Interactive Bench",
  "## 8. Misconceptions and Counterexamples",
  "## 9. Challenge Asset Library",
  "## 10. Transfer Case",
  "## 12. Director Observation and Scheduling Cues",
]) {
  assert.ok(lesson.includes(heading), `missing required section: ${heading}`);
}

for (const phrase of [
  "0<η<2/λmax",
  "condition number is κ=λmax/λmin",
  "cannot be simplified to \"automatically amplifying the learning rate\"",
  "Do not treat a temporary drop in loss as already converged",
  "Do not equate adaptive optimizers like Adam with exact H⁻¹ preconditioning",
  "quadratic model is a local microscope",
]) {
  assert.ok(lesson.includes(phrase), `actor brief lost guardrail: ${phrase}`);
}

const formulaIds = [...lesson.matchAll(/^\| `(quadratic-[^`]+|gd-update|eigen-update|stability|condition-number|spectral-radius|momentum|preconditioned|ideal-preconditioner)` \|/gm)].map((m) => m[1]);
assert.equal(new Set(formulaIds).size, 10, "expected ten unique formula assets");

const presetSection = lesson.slice(
  lesson.indexOf("### 6.4 Human-Calibrated Presets"),
  lesson.indexOf("### 6.5 Verdict Predicates"),
);
const presetIds = [...presetSection.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]);
assert.equal(new Set(presetIds).size, 9, "expected nine unique bench presets");

const misconceptionSection = lesson.slice(
  lesson.indexOf("## 8. Misconceptions and Counterexamples"),
  lesson.indexOf("## 9. Challenge Asset Library"),
);
const misconceptionRows = [...misconceptionSection.matchAll(/^\| `(m-[^`]+)` \|.*?\| `([^`]+)` \|/gm)];
const misconceptionIds = new Set(misconceptionRows.map((m) => m[1]));
assert.equal(misconceptionIds.size, 8, "expected eight unique misconceptions");
for (const [, misconceptionId, presetId] of misconceptionRows) {
  assert.ok(presetIds.includes(presetId), `${misconceptionId} references missing preset ${presetId}`);
}

// §6.5 verdict predicate table: challenge verdicts may only reference predicates declared here.
const predicateSection = lesson.slice(
  lesson.indexOf("### 6.5 Verdict Predicates"),
  lesson.indexOf("## 7. Figure Asset Library"),
);
const predicateIds = new Set([...predicateSection.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]));
assert.ok(predicateIds.size >= 5, "expected at least five bench predicates");

// §9 challenge asset library: each challenge has a task, prediction, and verdict.
// Exactly one prediction is correct, wrong options map to known misconceptions,
// and the verdict references a predicate declared in §6.5.
const challengeSection = lesson.slice(
  lesson.indexOf("## 9. Challenge Asset Library"),
  lesson.indexOf("## 10. Transfer Case"),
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
  assert.ok(/^Task:/m.test(challenge), `${challengeId} must state a bench task`);
  assert.ok(/^Prediction\s*—/m.test(challenge), `${challengeId} must have a prediction stem`);
  const correct = (challenge.match(/→ correct/g) ?? []).length;
  const mapped = [...challenge.matchAll(/→ `(m-[^`]+)`/g)].map((m) => m[1]);
  assert.equal(correct, 1, `${challengeId} must have exactly one correct prediction option`);
  assert.ok(mapped.length >= 3, `${challengeId} must map every wrong option to a misconception`);
  for (const misconceptionId of mapped) {
    assert.ok(misconceptionIds.has(misconceptionId), `${challengeId} references missing ${misconceptionId}`);
  }
  const verdictPredicate = challenge.match(/^Verdict: `([^`]+)`/m)?.[1];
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
