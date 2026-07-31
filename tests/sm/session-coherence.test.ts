import { describe, expect, it } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { createBoardStore } from "@/lib/board/store";
import type { DirectorResponse } from "@/lib/director/types";
import { lessonPackSchema } from "@/lib/lesson/types";
import { StageManager } from "@/lib/sm/stage-manager";

const pack = lessonPackSchema.parse(lessonPackJson);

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
        toolCalls: [],
        conclusions: [
          "Course complete. You can now diagnose the next optimizer incident.",
        ],
      },
    ]);

    await manager.submitText("Finish the course.");

    expect(manager.getSnapshot().lessonComplete).toBe(true);
    expect(manager.getSnapshot().conversation.at(-1)).toMatchObject({
      role: "director",
      text: expect.stringContaining("Course complete"),
    });
  });
});
