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
import { lessonPackSchema } from "@/lib/lesson/types";
import { StageManager, type DirectorClient } from "@/lib/sm/stage-manager";
import { summarizeOptimizerEvents } from "@/lib/summarizer/optimizer";

const pack = lessonPackSchema.parse(lessonPackJson);
const catalog = buildBoardCatalog(pack);

function setup(options?: {
  responses?: DirectorResponse[];
  mode?: "normal" | "demo" | "test";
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
    now: () => ++clock,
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
        beatId: "beat-condition-number",
        toolCalls: [],
        conclusions: ["Let's test the claim."],
        diagnosis: "m-small-always-safe",
        confirmedPrediction: "Small learning rates are always safe",
      },
      {
        beatId: "beat-condition-number",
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

  it("does not advance a beat whose entry preset was rejected or omitted", async () => {
    const { manager } = setup({
      responses: [
        {
          beatId: "beat-same-eta-canyon",
          toolCalls: [],
          conclusions: [],
        },
      ],
    });
    await manager.submitText("Move on without applying the terrain.");
    expect(manager.getSnapshot().currentBeatId).toBe("beat-round-bowl");
    expect(manager.getSnapshot().errors.at(-1)?.message).toContain(
      "entry preset same-eta-canyon was not applied",
    );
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

  it("fake session covers transcript, response race, tool boundary, and fallback with zero network", async () => {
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
    expect(captions).toContain("latest");
    expect(captions).not.toContain("superseded");
    expect(tools).toHaveBeenCalledWith(
      "bench_preset",
      expect.objectContaining({ presetId: "round-bowl" }),
    );
    expect(fallbacks).toEqual(["local cut"]);
  });
});
