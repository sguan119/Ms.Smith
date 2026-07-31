import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { FakeActorSession } from "@/lib/actor/fake-session";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { createBoardStore } from "@/lib/board/store";
import type {
  DirectorResponse,
  DirectorRoundRequest,
} from "@/lib/director/types";
import { parseToolArguments } from "@/lib/director/tools";
import { learnerCopy } from "@/lib/i18n/learner-copy";
import { lessonPackSchema } from "@/lib/lesson/types";
import { StageManager, type DirectorClient } from "@/lib/sm/stage-manager";
import { summarizeOptimizerEvents } from "@/lib/summarizer/optimizer";

const pack = lessonPackSchema.parse(lessonPackJson);
const catalog = buildBoardCatalog(pack);

function setup(options?: {
  responses?: DirectorResponse[];
  mode?: "normal" | "demo" | "test";
  now?: () => number;
  injectConclusion?: (text: string) => void;
}) {
  const board = createBoardStore(catalog);
  const requests: DirectorRoundRequest[] = [];
  let index = 0;
  const callDirector: DirectorClient = async (request) => {
    requests.push(request);
    const result = options?.responses?.[index++];
    if (!result) throw new Error("deterministic Director 503");
    return result;
  };
  let clock = 1000;
  const manager = new StageManager({
    pack,
    catalog,
    boardStore: board,
    callDirector,
    mode: options?.mode,
    now: options?.now ?? (() => ++clock),
    injectConclusion: options?.injectConclusion,
  });
  return { board, manager, requests };
}

describe("Step 6 product states and fixed-path evidence", () => {
  it("A1/A2 exposes one lesson guidance plus a perceivable loading state", () => {
    const source = readFileSync(
      join(process.cwd(), "app", "HomeEntry.tsx"),
      "utf8",
    );
    expect(source).toContain("Optimization Canyon");
    expect(source).toContain("Enter the learning-rate lab");
    expect(source).toContain("Loading lesson pack…");
    expect(source).toContain('role="status"');
    expect(source).toContain(
      'router.push(testTransport ? "/classroom?test=e2e" : "/classroom")',
    );
  });

  it("records challenge prediction, pure verdict, and append-only placement", () => {
    const { board, manager } = setup();
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.executeTool("board_add", { elementId: "ch-find-max-eta" });
    manager.executeTool("board_add", { elementId: "gd-update" });
    const before = board
      .getState()
      .boards.flatMap((item) => item.elements)
      .map(({ instanceId, placement }) => ({ instanceId, placement }));

    expect(manager.recordChallengePrediction("ch-find-max-eta", 0)).toBe(true);
    expect(manager.evaluateChallenge("ch-find-max-eta")).toBe("fail");

    const after = board
      .getState()
      .boards.flatMap((item) => item.elements)
      .map(({ instanceId, placement }) => ({ instanceId, placement }));
    expect(after).toEqual(before);
    expect(manager.getSnapshot().executionHistory).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "prediction",
          name: "ch-find-max-eta",
          status: "recorded",
        }),
        expect.objectContaining({
          kind: "verdict",
          detail: expect.stringContaining("directorCalls=0"),
        }),
      ]),
    );
  });

  it("seeds the fixed challenge with the exact terrain declared on its card", () => {
    const classroomSource = readFileSync(
      join(process.cwd(), "app", "(classroom)", "ClassroomBoard.tsx"),
      "utf8",
    );
    const seedSource = classroomSource.slice(
      classroomSource.indexOf("const seedFixedPath"),
      classroomSource.indexOf("const emitSearchStrategy"),
    );
    const addBenchAt = seedSource.indexOf(
      'manager.executeTool("board_add", { elementId: "quadratic-optimizer" })',
    );
    const applyPresetAt = seedSource.indexOf('presetId: "knife-edge"');
    const addChallengeAt = seedSource.indexOf(
      'manager.executeTool("board_add", { elementId: "ch-find-max-eta" })',
    );
    expect(addBenchAt).toBeGreaterThanOrEqual(0);
    expect(applyPresetAt).toBeGreaterThan(addBenchAt);
    expect(addChallengeAt).toBeGreaterThan(applyPresetAt);

    const { board, manager } = setup();
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.executeTool("bench_preset", {
      benchId: "quadratic-optimizer",
      presetId: "knife-edge",
    });
    manager.executeTool("board_add", { elementId: "ch-find-max-eta" });

    const elements = board.getState().boards.flatMap((item) => item.elements);
    const bench = elements.find(
      (element) =>
        element.type === "bench" &&
        element.elementId === "quadratic-optimizer",
    );
    const challenge = elements.find(
      (element) =>
        element.type === "challenge" &&
        element.elementId === "ch-find-max-eta",
    );
    expect(bench).toMatchObject({
      type: "bench",
      presetId: "knife-edge",
      declaredState: expect.objectContaining({ lambda: [10, 1], eta: 0.2 }),
    });
    expect(challenge).toMatchObject({
      type: "challenge",
      task: expect.stringContaining("λ = {10, 1}"),
    });
  });

  it("summarizes real rapid eta interaction into strategy evidence with no raw stream", async () => {
    const { manager, requests } = setup({
      responses: [
        {
          beatId: "beat-round-bowl",
          toolCalls: [],
          conclusions: [],
        },
      ],
    });
    const eta = [0.5, 1.1, 0.7, 0.95, 0.82, 0.9, 0.86, 0.88];
    const summaries = summarizeOptimizerEvents(
      eta.map((value, index) => ({
        type: "drag-eta" as const,
        eta: value,
        timestamp: index * 120,
      })),
    );
    for (const summary of summaries) {
      manager.addSemanticEvent({
        type: summary.type,
        message: summary.message,
        timestamp: 10,
      });
    }
    await manager.submitText("I narrowed the interval by bisection.");
    expect(requests[0].context.semanticEvents[0].message).toMatch(
      /range .*reversal/,
    );
    expect(manager.getSnapshot().directorInputs.at(-1)).toMatchObject({
      containsRawPointerEvents: false,
      semanticSummary: [expect.stringMatching(/reversal/)],
    });
    expect(JSON.stringify(requests[0])).not.toContain("drag-eta");
  });

  it("records assertion before the directed canyon preset and recipe", async () => {
    const responses: DirectorResponse[] = [
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: ["Let's test the claim."],
        diagnosis: "m-small-always-safe",
        confirmedPrediction: "Small learning rates are always safe",
      },
      {
        beatId: "beat-round-bowl",
        toolCalls: [
          {
            callId: "canyon",
            name: "bench_preset",
            arguments: {
              benchId: "quadratic-optimizer",
              presetId: "tiny-but-slow",
              misconceptionId: "m-small-always-safe",
              rationale: "Stable can still be inefficient.",
            },
          },
        ],
        conclusions: [],
      },
    ];
    const { manager } = setup({ responses });
    await manager.submitText("Small learning rates are always safe");
    const prediction = manager
      .getSnapshot()
      .predictions.find((item) => item.source === "assertion");
    expect(prediction).toBeDefined();
    expect(manager.getSnapshot().recipes).toHaveLength(0);
    await manager.submitText("Apply the canyon.");
    const recipe = manager.getSnapshot().recipes[0];
    expect(recipe.timestamp).toBeGreaterThan(prediction!.timestamp);
    expect(
      manager
        .getSnapshot()
        .executionHistory.filter(
          (item) =>
            item.kind === "tool" &&
            item.name === "bench_preset" &&
            item.detail.includes("tiny-but-slow"),
        )[0].timestamp,
    ).toBeGreaterThan(prediction!.timestamp);
  });

  it("rejects transient patch keys and keeps illegal commands recipe-free", () => {
    const { manager } = setup();
    expect(
      parseToolArguments("bench_set_state", {
        benchId: "quadratic-optimizer",
        patch: { eta: 0.2, ball: [1, 2], step: 8, running: true },
      }).success,
    ).toBe(false);
    expect(
      manager.executeTool("bench_set_state", {
        benchId: "quadratic-optimizer",
        patch: { eta: 0.2, trajectory: [[1, 2]] },
      }).ok,
    ).toBe(false);
    expect(manager.getSnapshot().recipes).toHaveLength(0);
  });

  it("repairs a missing entry preset once without applying the rejected response", async () => {
    const injectConclusion = vi.fn();
    const { manager, requests } = setup({
      responses: [
        {
          beatId: "beat-same-eta-canyon",
          toolCalls: [],
          conclusions: ["This premature conclusion must not be spoken."],
        },
        {
          beatId: "beat-round-bowl",
          toolCalls: [
            {
              callId: "repair-preset",
              name: "bench_preset",
              arguments: {
                benchId: "quadratic-optimizer",
                presetId: "same-eta-canyon",
              },
            },
            {
              callId: "repair-figure",
              name: "board_add",
              arguments: { elementId: "fig-eigen-direction" },
            },
            {
              callId: "repair-key-point",
              name: "board_add",
              arguments: { elementId: "kp-oscillation-has-structure" },
            },
          ],
          conclusions: [],
        },
        {
          beatId: "beat-same-eta-canyon",
          toolCalls: [],
          conclusions: ["Now predict which direction will oscillate."],
        },
      ],
      injectConclusion,
    });
    await manager.submitText(
      "The run converged directly to the center in eight steps.",
    );

    expect(requests).toHaveLength(3);
    expect(requests[1].toolResults[0]).toMatchObject({
      output: {
        status: "rejected",
        reason: "missing-required-entry-actions",
        requiredToolCall: {
          name: "bench_preset",
          arguments: {
            benchId: "quadratic-optimizer",
            presetId: "same-eta-canyon",
          },
        },
        requiredToolCalls: [
          {
            name: "bench_preset",
            arguments: {
              benchId: "quadratic-optimizer",
              presetId: "same-eta-canyon",
            },
          },
          {
            name: "board_add",
            arguments: { elementId: "fig-eigen-direction" },
          },
          {
            name: "board_add",
            arguments: { elementId: "kp-oscillation-has-structure" },
          },
        ],
        requiredEntryActions: [
          {
            do: "preset",
            benchId: "quadratic-optimizer",
            presetId: "same-eta-canyon",
          },
          { do: "add", id: "fig-eigen-direction" },
          { do: "add", id: "kp-oscillation-has-structure" },
        ],
      },
    });
    expect(manager.getSnapshot().currentBeatId).toBe(
      "beat-same-eta-canyon",
    );
    expect(requests[2].toolResults).toHaveLength(4);
    expect(requests[2].toolResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ callId: "repair-preset" }),
        expect.objectContaining({ callId: "repair-figure" }),
        expect.objectContaining({ callId: "repair-key-point" }),
      ]),
    );
    expect(manager.executionTrace).toEqual([
      "tool:bench_preset",
      "tool:board_add",
      "tool:board_add",
      "conclusion:Now predict which direction will oscillate.",
    ]);
    expect(injectConclusion).toHaveBeenCalledTimes(1);
    expect(injectConclusion).toHaveBeenCalledWith(
      "Now predict which direction will oscillate.",
    );
    expect(
      manager
        .getSnapshot()
        .conversation.some(
          (entry) =>
            entry.text === "This premature conclusion must not be spoken.",
        ),
    ).toBe(false);
    expect(manager.getSnapshot().errors).toHaveLength(0);
  });

  it("atomically repairs every entry action before a conclusion-only implicit advance", async () => {
    const injectConclusion = vi.fn();
    const { board, manager, requests } = setup({
      responses: [
        {
          beatId: "beat-same-eta-canyon",
          toolCalls: [
            {
              callId: "seed-canyon",
              name: "bench_preset",
              arguments: {
                benchId: "quadratic-optimizer",
                presetId: "same-eta-canyon",
              },
            },
            {
              callId: "seed-direction",
              name: "board_add",
              arguments: { elementId: "fig-eigen-direction" },
            },
            {
              callId: "seed-structure",
              name: "board_add",
              arguments: { elementId: "kp-oscillation-has-structure" },
            },
          ],
          conclusions: ["The canyon setup is ready."],
        },
        {
          beatId: "beat-multiplier-stability",
          toolCalls: [],
          conclusions: ["Premature multiplier conclusion."],
        },
        {
          beatId: "beat-same-eta-canyon",
          toolCalls: [
            {
              callId: "repair-eigen-update",
              name: "board_add",
              arguments: { elementId: "eigen-update" },
            },
            {
              callId: "repair-regime",
              name: "board_add",
              arguments: { elementId: "fig-multiplier-regime" },
            },
            {
              callId: "repair-stability",
              name: "board_add",
              arguments: { elementId: "stability" },
            },
            {
              callId: "repair-knife-edge",
              name: "bench_preset",
              arguments: {
                benchId: "quadratic-optimizer",
                presetId: "knife-edge",
              },
            },
            {
              callId: "repair-challenge",
              name: "board_add",
              arguments: { elementId: "ch-find-max-eta" },
            },
          ],
          conclusions: [],
        },
        {
          beatId: "beat-multiplier-stability",
          toolCalls: [],
          conclusions: ["Now derive the stable multiplier range."],
        },
      ],
      injectConclusion,
    });
    manager.executeTool("board_add", {
      elementId: "quadratic-optimizer",
    });

    await manager.submitText("The canyon oscillates in the steep direction.");
    expect(manager.getSnapshot().currentBeatId).toBe("beat-same-eta-canyon");
    const traceBeforeMultiplier = manager.executionTrace.length;

    await manager.submitText(
      "At eta 0.2, the steep multiplier is minus one, causing constant alternating oscillation.",
    );

    expect(requests).toHaveLength(4);
    expect(requests[2].toolResults[0]).toMatchObject({
      output: {
        status: "rejected",
        reason: "missing-required-entry-actions",
        targetBeatId: "beat-multiplier-stability",
        requiredToolCalls: [
          {
            name: "board_add",
            arguments: { elementId: "eigen-update" },
          },
          {
            name: "board_add",
            arguments: { elementId: "fig-multiplier-regime" },
          },
          {
            name: "board_add",
            arguments: { elementId: "stability" },
          },
          {
            name: "bench_preset",
            arguments: {
              benchId: "quadratic-optimizer",
              presetId: "knife-edge",
            },
          },
          {
            name: "board_add",
            arguments: { elementId: "ch-find-max-eta" },
          },
        ],
      },
    });
    expect(requests[3].toolResults).toHaveLength(6);
    expect(manager.getSnapshot().currentBeatId).toBe(
      "beat-multiplier-stability",
    );
    expect(manager.executionTrace.slice(traceBeforeMultiplier)).toEqual([
      "tool:board_add",
      "tool:board_add",
      "tool:board_add",
      "tool:bench_preset",
      "tool:board_add",
      "conclusion:Now derive the stable multiplier range.",
    ]);
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .map((element) => element.elementId),
    ).toEqual(
      expect.arrayContaining([
        "eigen-update",
        "fig-multiplier-regime",
        "stability",
        "ch-find-max-eta",
      ]),
    );
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .find((element) => element.elementId === "quadratic-optimizer"),
    ).toMatchObject({ presetId: "knife-edge" });
    expect(
      manager
        .getSnapshot()
        .conversation.some(
          (entry) => entry.text === "Premature multiplier conclusion.",
        ),
    ).toBe(false);
    expect(injectConclusion).toHaveBeenCalledTimes(2);
    expect(manager.getSnapshot().errors).toHaveLength(0);
  });

  it("accumulates seven entry actions across three restricted repair rounds", async () => {
    const injectConclusion = vi.fn();
    const { board, manager, requests } = setup({
      responses: [
        {
          beatId: "beat-fix-dynamics",
          toolCalls: [],
          conclusions: ["premature transition"],
        },
        {
          beatId: "beat-round-bowl",
          toolCalls: [
            {
              callId: "add-momentum",
              name: "board_add",
              arguments: { elementId: "momentum" },
            },
            {
              callId: "preset-momentum",
              name: "bench_preset",
              arguments: {
                benchId: "quadratic-optimizer",
                presetId: "momentum-rescue",
              },
            },
            {
              callId: "duplicate-momentum",
              name: "board_add",
              arguments: { elementId: "momentum" },
            },
            {
              callId: "unrelated-formula",
              name: "board_add",
              arguments: { elementId: "gd-update" },
            },
          ],
          conclusions: ["ignore this partial conclusion"],
        },
        {
          beatId: "beat-round-bowl",
          toolCalls: [
            {
              callId: "add-momentum-keypoint",
              name: "board_add",
              arguments: { elementId: "kp-momentum-mechanism" },
            },
            {
              callId: "add-preconditioned",
              name: "board_add",
              arguments: { elementId: "preconditioned" },
            },
            {
              callId: "add-preconditioning-figure",
              name: "board_add",
              arguments: { elementId: "fig-preconditioning-geometry" },
            },
          ],
          conclusions: [],
        },
        {
          beatId: "beat-round-bowl",
          toolCalls: [
            {
              callId: "preset-preconditioned",
              name: "bench_preset",
              arguments: {
                benchId: "quadratic-optimizer",
                presetId: "diag-preconditioned",
              },
            },
            {
              callId: "add-fix-challenge",
              name: "board_add",
              arguments: { elementId: "ch-fix-the-canyon" },
            },
          ],
          conclusions: [],
        },
        {
          beatId: "beat-fix-dynamics",
          toolCalls: [],
          conclusions: ["Compare what each repair changed."],
        },
      ],
      injectConclusion,
    });
    manager.executeTool("board_add", {
      elementId: "quadratic-optimizer",
    });
    const traceBeforeTransition = manager.executionTrace.length;

    await manager.submitText("Show me both repair strategies.");

    expect(requests).toHaveLength(5);
    expect(requests[2].toolResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          callId: "duplicate-momentum",
          output: expect.objectContaining({ status: "rejected" }),
        }),
        expect.objectContaining({
          callId: "unrelated-formula",
          output: expect.objectContaining({ status: "rejected" }),
        }),
      ]),
    );
    expect(manager.getSnapshot().currentBeatId).toBe("beat-fix-dynamics");
    expect(manager.executionTrace.slice(traceBeforeTransition)).toEqual([
      "tool:board_add",
      "tool:bench_preset",
      "tool:board_add",
      "tool:board_add",
      "tool:board_add",
      "tool:bench_preset",
      "tool:board_add",
      "conclusion:Compare what each repair changed.",
    ]);
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .filter((element) => element.elementId === "momentum"),
    ).toHaveLength(1);
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .some((element) => element.elementId === "gd-update"),
    ).toBe(false);
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .find((element) => element.elementId === "quadratic-optimizer"),
    ).toMatchObject({ presetId: "diag-preconditioned" });
    expect(injectConclusion).toHaveBeenCalledTimes(1);
    expect(
      manager
        .getSnapshot()
        .conversation.some(
          (entry) =>
            entry.text === "premature transition" ||
            entry.text === "ignore this partial conclusion",
        ),
    ).toBe(false);
    expect(manager.getSnapshot().errors).toHaveLength(0);
  });

  it("falls back safely after one failed repair and allows the next turn to transition", async () => {
    const injectConclusion = vi.fn();
    const { manager, requests } = setup({
      responses: [
        {
          beatId: "beat-fix-dynamics",
          toolCalls: [],
          conclusions: ["premature"],
        },
        {
          beatId: "beat-fix-dynamics",
          toolCalls: [],
          conclusions: ["still premature"],
        },
        {
          beatId: "beat-fix-dynamics",
          toolCalls: [],
          conclusions: ["still premature again"],
        },
        {
          beatId: "beat-fix-dynamics",
          toolCalls: [],
          conclusions: ["repair budget exhausted"],
        },
        {
          beatId: "beat-fix-dynamics",
          toolCalls: [
            {
              callId: "retry-momentum",
              name: "board_add",
              arguments: { elementId: "momentum" },
            },
            {
              callId: "retry-momentum-preset",
              name: "bench_preset",
              arguments: {
                benchId: "quadratic-optimizer",
                presetId: "momentum-rescue",
              },
            },
            {
              callId: "retry-momentum-keypoint",
              name: "board_add",
              arguments: { elementId: "kp-momentum-mechanism" },
            },
            {
              callId: "retry-preconditioned",
              name: "board_add",
              arguments: { elementId: "preconditioned" },
            },
            {
              callId: "retry-preconditioning-figure",
              name: "board_add",
              arguments: { elementId: "fig-preconditioning-geometry" },
            },
            {
              callId: "retry-preconditioned-preset",
              name: "bench_preset",
              arguments: {
                benchId: "quadratic-optimizer",
                presetId: "diag-preconditioned",
              },
            },
            {
              callId: "retry-fix-challenge",
              name: "board_add",
              arguments: { elementId: "ch-fix-the-canyon" },
            },
          ],
          conclusions: ["Now compare the two repair mechanisms."],
        },
      ],
      injectConclusion,
    });
    manager.setChannel("voice");

    expect(
      manager.submitVoiceTranscript(
        "Momentum changes dynamics while preconditioning changes effective geometry.",
      ),
    ).toBe("accepted");
    await vi.waitFor(() => expect(requests).toHaveLength(4));
    await vi.waitFor(() =>
      expect(manager.getSnapshot().directorFallback).not.toBeNull(),
    );

    expect(requests).toHaveLength(4);
    expect(requests[1].toolResults[0]).toMatchObject({
      output: {
        status: "rejected",
        reason: "missing-required-entry-actions",
        targetBeatId: "beat-fix-dynamics",
        requiredToolCall: {
          name: "board_add",
          arguments: { elementId: "momentum" },
        },
      },
    });
    expect(manager.getSnapshot().currentBeatId).toBe("beat-round-bowl");
    expect(manager.getSnapshot().directorFallback?.message).toContain(
      "board, bench, and class history are safe",
    );
    expect(
      manager
        .getSnapshot()
        .conversation.some(
          (entry) =>
            entry.role === "system" &&
            entry.text.includes("keep experimenting or retry"),
        ),
    ).toBe(true);
    expect(manager.getSnapshot().errors).toHaveLength(0);
    expect(JSON.stringify(manager.getSnapshot().conversation)).not.toContain(
      "transition repair exhausted",
    );
    expect(injectConclusion).not.toHaveBeenCalled();
    expect(manager.executionTrace).toEqual([]);

    expect(manager.submitVoiceTranscript("Please retry that transition.")).toBe(
      "accepted",
    );
    await vi.waitFor(() =>
      expect(manager.getSnapshot().currentBeatId).toBe("beat-fix-dynamics"),
    );

    expect(requests).toHaveLength(5);
    expect(manager.getSnapshot().currentBeatId).toBe("beat-fix-dynamics");
    expect(manager.getSnapshot().directorFallback).toBeNull();
    expect(manager.getSnapshot().errors).toHaveLength(0);
    expect(injectConclusion).toHaveBeenCalledTimes(1);
    expect(injectConclusion).toHaveBeenCalledWith(
      "Now compare the two repair mechanisms.",
    );
    expect(manager.executionTrace).toEqual([
      "tool:board_add",
      "tool:bench_preset",
      "tool:board_add",
      "tool:board_add",
      "tool:board_add",
      "tool:bench_preset",
      "tool:board_add",
      "conclusion:Now compare the two repair mechanisms.",
    ]);
  });

  it("G4 shows honest Director fallback while preserving operable class state", async () => {
    const { board, manager } = setup();
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    const before = board.getState().appendLog;
    await manager.submitText("This request fails.");
    expect(manager.getSnapshot().directorFallback?.message).toContain(
      "board, bench, and class history are safe",
    );
    expect(board.getState().appendLog).toEqual(before);
    expect(
      manager.executeTool("bench_preset", {
        benchId: "quadratic-optimizer",
        presetId: "round-bowl",
      }).ok,
    ).toBe(true);
  });
});

describe("Step 6 demo and zero-network fake Actor", () => {
  it("H1 reveals the demo bench only after the Actor delivers the opening", () => {
    const { board, manager } = setup({ mode: "demo" });
    expect(manager.startDemoOpening()).toBe(true);
    expect(manager.getSnapshot().conversation[0].text).toBe(
      "Hi there! Since this is a hackathon demo and time is limited, let's start straight from the bench and see how the learning rate changes the training trajectory. You can interrupt me at any time; and if you'd rather learn from the beginning, I'll start from the top of the course right away.",
    );
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .find((item) => item.elementId === "quadratic-optimizer"),
    ).toBeUndefined();
    expect(manager.executionTrace).toEqual([]);
    expect(manager.completeDemoOpening()).toBe(true);
    expect(manager.executionTrace.slice(0, 2)).toEqual([
      "tool:board_add",
      "tool:bench_preset",
    ]);
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .find((item) => item.elementId === "quadratic-optimizer"),
    ).toMatchObject({ presetId: "round-bowl" });
    expect(manager.startDemoOpening()).toBe(false);
    expect(manager.completeDemoOpening()).toBe(false);
  });

  it("H1 localizes the validated opening before the Actor reveals the bench", () => {
    const { board, manager } = setup({ mode: "demo" });
    expect(manager.startDemoOpening("es")).toBe(true);
    expect(manager.getSnapshot().conversation[0].text).toBe(
      learnerCopy("es").demoOpening,
    );
    expect(manager.getSnapshot().conversation[0].text).not.toBe(
      learnerCopy("en").demoOpening,
    );
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .find((item) => item.elementId === "quadratic-optimizer"),
    ).toBeUndefined();

    expect(manager.completeDemoOpening()).toBe(true);
    expect(
      board
        .getState()
        .boards.flatMap((item) => item.elements)
        .find((item) => item.elementId === "quadratic-optimizer"),
    ).toMatchObject({ presetId: "round-bowl" });
  });

  it("localizes demo start-over and both Stage fallbacks", async () => {
    const injectConclusion = vi.fn();
    const { manager } = setup({
      mode: "demo",
      injectConclusion,
    });
    manager.startDemoOpening("es");
    manager.setChannel("voice");

    expect(
      manager.submitVoiceTranscript(
        "Quiero empezar desde el principio.",
        "es",
      ),
    ).toBe("handled");
    expect(manager.getSnapshot().conversation.at(-1)?.text).toBe(
      learnerCopy("es").demoStartOver,
    );
    expect(injectConclusion).toHaveBeenCalledWith(
      learnerCopy("es").demoStartOver,
      { interruptible: false },
    );

    manager.recordActorTranscript(learnerCopy("es").demoStartOver);
    expect(
      manager
        .getSnapshot()
        .conversation.filter(
          (entry) => entry.text === learnerCopy("es").demoStartOver,
        ),
    ).toHaveLength(1);

    manager.degradeToText("safe technical detail");
    expect(manager.getSnapshot().conversation.at(-1)?.text).toBe(
      learnerCopy("es").voiceFallbackMessage,
    );
    expect(
      manager
        .getSnapshot()
        .executionHistory.findLast(
          (entry) => entry.name === "voice-to-text",
        )?.detail,
    ).toBe("safe technical detail");

    const failing = setup();
    await failing.manager.submitText("Continúa.", "es");
    expect(failing.manager.getSnapshot().directorFallback?.message).toBe(
      learnerCopy("es").directorFallbackMessage,
    );
  });

  it("H2 exits the shortcut exactly and does not repeat the hackathon line", async () => {
    const { manager } = setup({ mode: "demo" });
    manager.startDemoOpening();
    await manager.submitText("Can we start from the beginning?");
    const snapshot = manager.getSnapshot();
    expect(snapshot.demoShortcutActive).toBe(false);
    expect(snapshot.currentBeatId).toBe("beat-round-bowl");
    expect(snapshot.conversation.at(-1)?.text).toBe(
      "Sure, let's start from the beginning.",
    );
    expect(
      snapshot.conversation.filter((item) => item.text.includes("hackathon")),
    ).toHaveLength(1);
  });

  it("H2 exits from a Chinese voice request and ignores only its split VAD tail", async () => {
    let now = 1_000;
    const injectConclusion = vi.fn();
    const { manager, requests } = setup({
      mode: "demo",
      now: () => now,
      injectConclusion,
      responses: [
        {
          beatId: "beat-round-bowl",
          toolCalls: [],
          conclusions: ["The first lesson turn continues normally."],
        },
      ],
    });
    manager.startDemoOpening();
    manager.completeDemoOpening();
    manager.setChannel("voice");

    expect(manager.submitVoiceTranscript("我想从头开始学。", "en")).toBe(
      "handled",
    );
    now += 1_800;
    expect(
      manager.submitVoiceTranscript("步骤 Hackathon 流程。", "en"),
    ).toBe("suppressed");
    now += 2_329;
    expect(
      manager.submitVoiceTranscript("请从课程第一步开始。", "en"),
    ).toBe("suppressed");
    now += 100;
    expect(
      manager.submitVoiceTranscript("请从课程第一部开始。", "en"),
    ).toBe("suppressed");

    let snapshot = manager.getSnapshot();
    expect(snapshot.demoShortcutActive).toBe(false);
    expect(snapshot.currentBeatId).toBe(pack.plan[0].id);
    expect(snapshot.conversation.at(-1)?.text).toBe(
      "Sure, let's start from the beginning.",
    );
    expect(
      snapshot.conversation.some(
        (entry) =>
          entry.text === "步骤 Hackathon 流程。" ||
          entry.text === "请从课程第一步开始。" ||
          entry.text === "请从课程第一部开始。",
      ),
    ).toBe(false);
    expect(requests).toHaveLength(0);
    expect(snapshot.errors).toHaveLength(0);
    expect(injectConclusion).toHaveBeenCalledWith(
      "Sure, let's start from the beginning.",
      { interruptible: false },
    );

    now += 1;
    expect(
      manager.submitVoiceTranscript(
        "Why do we begin with the round bowl?",
        "en",
      ),
    ).toBe("accepted");
    now += 100;
    expect(
      manager.submitVoiceTranscript("请从课程第一步开始。", "en"),
    ).toBe("suppressed");

    await vi.waitFor(() => expect(requests).toHaveLength(1));
    snapshot = manager.getSnapshot();
    expect(requests[0].context.conversationTail.at(-1)).toMatchObject({
      role: "student",
      text: "Why do we begin with the round bowl?",
    });
    await vi.waitFor(() =>
      expect(manager.getSnapshot().conversation.at(-1)?.text).toBe(
        "The first lesson turn continues normally.",
      ),
    );
    snapshot = manager.getSnapshot();
    expect(snapshot.conversation.at(-1)?.text).toBe(
      "The first lesson turn continues normally.",
    );
  });

  it("H2 accepts a legitimate fast voice turn and de-duplicates the delayed Actor confirmation", async () => {
    let now = 1_000;
    const { manager, requests } = setup({
      mode: "demo",
      now: () => now,
      responses: [
        {
          beatId: "beat-round-bowl",
          toolCalls: [],
          conclusions: ["Let's examine the round bowl first."],
        },
      ],
    });
    manager.startDemoOpening();
    manager.setChannel("voice");

    await manager.submitVoiceTranscript("我想从头开始学。", "en");
    now += 1_800;
    await manager.submitVoiceTranscript(
      "Why do we begin with the round bowl?",
      "en",
    );
    manager.recordActorTranscript("Sure, let's start from the beginning.");

    const snapshot = manager.getSnapshot();
    expect(requests).toHaveLength(1);
    expect(requests[0].context.conversationTail).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          role: "student",
          text: "Why do we begin with the round bowl?",
        }),
      ]),
    );
    expect(
      snapshot.conversation.filter(
        (entry) => entry.text === "Sure, let's start from the beginning.",
      ),
    ).toHaveLength(1);
  });

  it("fake session covers transcript, protected response queue, tool boundary, and fallback with zero network", async () => {
    const captions: string[] = [];
    const fallbacks: string[] = [];
    const tools = vi.fn(async () => ({ ok: false as const }));
    const transcripts = vi.fn(async () => undefined);
    const actor = new FakeActorSession({
      onCaption: ({ text }) => captions.push(text),
      onFallback: (reason) => fallbacks.push(reason),
      onActorTool: tools,
      onStudentTranscript: transcripts,
    });
    expect(await actor.connect()).toBe(true);
    await actor.emitStudentTranscript("spoken locally");
    actor.injectConclusion("superseded");
    actor.injectConclusion("latest");
    await Promise.resolve();
    await actor.emitTool("bench_preset", {
      benchId: "quadratic-optimizer",
      presetId: "round-bowl",
    });
    actor.interrupt("local cut");
    expect(actor.networkCalls).toBe(0);
    expect(transcripts).toHaveBeenCalledWith("spoken locally");
    expect(captions).toEqual([
      "spoken locally",
      "superseded",
      "latest",
    ]);
    expect(tools).toHaveBeenCalledWith(
      "bench_preset",
      expect.objectContaining({ presetId: "round-bowl" }),
    );
    expect(fallbacks).toEqual(["local cut"]);
  });
});
