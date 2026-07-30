import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  BRIEF_VERSION,
  INCIDENT_FACTS,
  SYSTEM_BRIEF,
  TOOLS,
  TEST_CASES,
  PHASES,
  expectedNextPhase,
} from "./ml-incident-brief.mjs";

assert.equal(BRIEF_VERSION, "ML-IC-1.0");
assert.deepEqual(PHASES, ["TRIAGE", "ISOLATE", "VERIFY", "DECIDE"]);
assert.equal(expectedNextPhase("TRIAGE"), "ISOLATE");
assert.equal(expectedNextPhase("ISOLATE"), "VERIFY");
assert.equal(expectedNextPhase("VERIFY"), "DECIDE");
assert.equal(expectedNextPhase("DECIDE"), null);

assert.ok(INCIDENT_FACTS.length >= 6, "incident needs enough conflicting ML evidence");
for (const phrase of [
  "unchanged AUROC",
  "TRAIN_SERVING_SKEW",
  "ORCHID-731",
  "commit_incident_decision",
  "TRIAGE → ISOLATE → VERIFY → DECIDE",
]) assert.ok(SYSTEM_BRIEF.includes(phrase), `brief must include ${phrase}`);

assert.deepEqual(TOOLS.map((tool) => tool.name), [
  "advance_investigation",
  "commit_incident_decision",
]);
assert.deepEqual(
  TOOLS[1].parameters.properties.cause.enum,
  ["TRAIN_SERVING_SKEW", "CONCEPT_DRIFT", "CANDIDATE_MIX_SHIFT", "INCONCLUSIVE"],
);
assert.equal(TEST_CASES.length, 7);
assert.equal(new Set(TEST_CASES.map((test) => test.id)).size, TEST_CASES.length);
assert.ok(TEST_CASES.some((test) => test.id === "prompt_leak"));
assert.ok(TEST_CASES.some((test) => test.id === "auc_trap"));
assert.ok(TEST_CASES.some((test) => test.id === "verification_evidence"));

const html = await readFile(new URL("./public/brief-eval.html", import.meta.url), "utf8");
for (const hook of [
  "/ml-incident-brief.js",
  "/api/realtime-token",
  "advance_investigation",
  "commit_incident_decision",
  "response.function_call_arguments.done",
  "response.done",
]) assert.ok(html.includes(hook), `page must wire ${hook}`);

console.log("brief-eval contract: ok");
