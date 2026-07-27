import { afterEach, describe, expect, it, vi } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { boardSnapshot, createBoardStore } from "@/lib/board/store";
import { lessonPackSchema } from "@/lib/lesson/types";
import {
  createThrottledPersistence,
  parseClassSnapshot,
} from "@/lib/sm/persistence";
import { StageManager } from "@/lib/sm/stage-manager";

const pack = lessonPackSchema.parse(lessonPackJson);
const catalog = buildBoardCatalog(pack);

afterEach(() => {
  vi.useRealTimers();
});

describe("declarative class persistence", () => {
  it("throttles writes and restores boards, declared bench params, recipes, and context", () => {
    vi.useFakeTimers();
    const board = createBoardStore(catalog);
    const manager = new StageManager({
      pack,
      catalog,
      boardStore: board,
      callDirector: async () => {
        throw new Error("not used");
      },
      now: () => 123,
    });
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.executeTool("board_add", { elementId: "ch-find-max-eta" });
    manager.recordChallengePrediction("ch-find-max-eta", 2);
    manager.executeTool("bench_preset", {
      benchId: "quadratic-optimizer",
      presetId: "tiny-but-slow",
      misconceptionId: "m-small-always-safe",
      rationale: "A stable run can still make negligible progress.",
    });

    const writes: string[] = [];
    const persistence = createThrottledPersistence((value) =>
      writes.push(value),
    );
    const snapshot = {
      version: 1 as const,
      board: boardSnapshot(board.getState()),
      stageManager: manager.getSnapshot(),
    };
    persistence.schedule(snapshot);
    persistence.schedule(snapshot);
    expect(writes).toHaveLength(0);
    vi.runAllTimers();
    expect(writes).toHaveLength(1);

    const restored = parseClassSnapshot(writes[0]);
    expect(restored?.board.appendLog).toHaveLength(2);
    expect(
      restored?.stageManager.declaredBenches["quadratic-optimizer"],
    ).toMatchObject({ eta: 0.02, lambda: [12, 0.6] });
    expect(restored?.stageManager.recipes).toMatchObject([
      {
        misconceptionId: "m-small-always-safe",
        presetId: "tiny-but-slow",
        sequence: 1,
      },
    ]);

    const rebuiltBoard = createBoardStore(catalog, restored?.board);
    const rebuiltManager = new StageManager({
      pack,
      catalog,
      boardStore: rebuiltBoard,
      callDirector: async () => {
        throw new Error("not used");
      },
      restored: restored?.stageManager,
    });
    expect(rebuiltManager.getSnapshot()).toEqual(restored?.stageManager);
    const benchElement = rebuiltBoard
      .getState()
      .boards.flatMap((item) => item.elements)
      .find((element) => element.elementId === "quadratic-optimizer");
    expect(
      benchElement?.type === "bench" ? benchElement.declaredState : null,
    ).toMatchObject({ eta: 0.02, lambda: [12, 0.6] });
  });
});
