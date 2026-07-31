import { describe, expect, it } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { createBoardStore } from "@/lib/board/store";
import type { DirectorResponse } from "@/lib/director/types";
import { lessonPackSchema } from "@/lib/lesson/types";
import { StageManager } from "@/lib/sm/stage-manager";

const pack = lessonPackSchema.parse(lessonPackJson);
const finalBeatEntryCalls: DirectorResponse["toolCalls"] = [
  {
    callId: "incident-card",
    name: "board_add",
    arguments: { elementId: "note-incident-card" },
  },
  {
    callId: "incident-challenge",
    name: "board_add",
    arguments: { elementId: "ch-incident-repro" },
  },
  {
    callId: "takeaway-one",
    name: "board_add",
    arguments: { elementId: "takeaway-1" },
  },
  {
    callId: "takeaway-four",
    name: "board_add",
    arguments: { elementId: "takeaway-4" },
  },
  {
    callId: "takeaway-five",
    name: "board_add",
    arguments: { elementId: "takeaway-5" },
  },
];

function managerFor(script: DirectorResponse[]) {
  const catalog = buildBoardCatalog(pack);
  const board = createBoardStore(catalog);
  let timestamp = 1_000;
  const manager = new StageManager({
    pack,
    catalog,
    boardStore: board,
    callDirector: async () => {
      const response = script.shift();
      if (!response) throw new Error("script exhausted");
      return response;
    },
    now: () => ++timestamp,
  });
  return { board, manager };
}

describe("classroom session coherence", () => {
  it("coalesces rapid fragments of one diagnosed spoken assertion", async () => {
    const { manager } = managerFor([
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: [],
        confirmedPrediction: "A smaller learning rate is always safer",
        diagnosis: "m-small-always-safe",
      },
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: [],
        confirmedPrediction:
          "I think a smaller learning rate is always safer for training",
        diagnosis: "m-small-always-safe",
      },
    ]);

    await manager.submitText("A smaller learning rate");
    await manager.submitText("is always safer for training");

    expect(
      manager
        .getSnapshot()
        .predictions.filter((prediction) => prediction.source === "assertion"),
    ).toEqual([
      expect.objectContaining({
        text: "I think a smaller learning rate is always safer for training",
        misconceptionId: "m-small-always-safe",
      }),
    ]);
  });

  it("records an explicit completion state from the final conclusion", async () => {
    const { manager } = managerFor([
      {
        beatId: pack.plan.at(-1)!.id,
        toolCalls: finalBeatEntryCalls,
        conclusions: [
          "You have completed the course. You successfully connected curvature, stability, and optimizer dynamics.",
        ],
      },
    ]);

    await manager.submitText("Finish the course.");

    expect(manager.getSnapshot().lessonComplete).toBe(true);
    expect(manager.getSnapshot().conversation.at(-1)).toMatchObject({
      role: "director",
      text: expect.stringContaining("completed the course"),
    });
  });

  it("records the live-equivalent Spanish completion at the final beat", async () => {
    const { manager } = managerFor([
      {
        beatId: pack.plan.at(-1)!.id,
        toolCalls: finalBeatEntryCalls,
        conclusions: [
          "Exacto: reducir η durante pocos pasos es un experimento mínimo y reversible. Si la oscilación se amortigua, respalda que cambió la curvatura local y la η original cruzó el límite de estabilidad. Esta conclusión es local: el modelo cuadrático no constituye una garantía global. Lección completada.",
        ],
      },
    ]);

    await manager.submitText(
      "Eso confirmaría un cambio de curvatura local que cruzó el límite.",
      "es",
    );

    expect(manager.getSnapshot().currentBeatId).toBe(
      "beat-transfer-incident",
    );
    expect(manager.getSnapshot().lessonComplete).toBe(true);
  });

  it("ignores student completion claims and Director completion wording off the final beat", async () => {
    const finalWithoutDirectorCompletion = managerFor([
      {
        beatId: pack.plan.at(-1)!.id,
        toolCalls: finalBeatEntryCalls,
        conclusions: [
          "You are ready to review the incident before we finish.",
        ],
      },
    ]).manager;

    await finalWithoutDirectorCompletion.submitText(
      "I have completed the course.",
    );
    expect(finalWithoutDirectorCompletion.getSnapshot().lessonComplete).toBe(
      false,
    );

    const nonFinalWithCompletionWording = managerFor([
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: ["You have completed the course."],
      },
    ]).manager;

    await nonFinalWithCompletionWording.submitText("Continue.");
    expect(nonFinalWithCompletionWording.getSnapshot().lessonComplete).toBe(
      false,
    );

    const nonFinalSpanishCompletion = managerFor([
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: ["Lección completada."],
      },
    ]).manager;

    await nonFinalSpanishCompletion.submitText("Continúa.", "es");
    expect(nonFinalSpanishCompletion.getSnapshot().lessonComplete).toBe(
      false,
    );
  });

  it("does not complete the final beat without affirmative completion semantics", async () => {
    const { manager } = managerFor([
      {
        beatId: pack.plan.at(-1)!.id,
        toolCalls: finalBeatEntryCalls,
        conclusions: ["La lección no está completada."],
      },
    ]);

    await manager.submitText("Revisa si queda algo pendiente.", "es");
    expect(manager.getSnapshot().currentBeatId).toBe(
      "beat-transfer-incident",
    );
    expect(manager.getSnapshot().lessonComplete).toBe(false);
  });
});
