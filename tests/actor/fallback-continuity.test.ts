import { describe, expect, it } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { createBoardStore } from "@/lib/board/store";
import { lessonPackSchema } from "@/lib/lesson/types";
import { StageManager } from "@/lib/sm/stage-manager";

const pack = lessonPackSchema.parse(lessonPackJson);

describe("Actor failure continuity", () => {
  it("rejects every Director-only command on the Actor channel", () => {
    const catalog = buildBoardCatalog(pack);
    const board = createBoardStore(catalog);
    const manager = new StageManager({
      pack,
      catalog,
      boardStore: board,
      callDirector: async () => {
        throw new Error("not used");
      },
    });
    const before = board.getState().appendLog;
    const forbidden: Array<[string, unknown]> = [
      ["board_add", { elementId: "gd-update" }],
      [
        "bench_preset",
        { benchId: "quadratic-optimizer", presetId: "round-bowl" },
      ],
      [
        "bench_set_state",
        { benchId: "quadratic-optimizer", patch: { eta: 0.2 } },
      ],
      ["board_break", {}],
      ["erase", { elementId: "gd-update" }],
    ];

    for (const [name, arguments_] of forbidden) {
      expect(manager.executeTool(name, arguments_, "actor").ok).toBe(false);
    }
    expect(board.getState().appendLog).toEqual(before);
    expect(manager.getSnapshot().declaredBenches).toEqual(
      Object.fromEntries(
        pack.benches.map((bench) => [bench.id, bench.initialState]),
      ),
    );
    expect(manager.getSnapshot().errors.map((error) => error.message)).toEqual(
      forbidden.map(([name]) => `unauthorized Actor tool: ${name}`),
    );
  });

  it("switches only the channel while preserving board, bench, and conversation", async () => {
    const catalog = buildBoardCatalog(pack);
    const board = createBoardStore(catalog);
    const manager = new StageManager({
      pack,
      catalog,
      boardStore: board,
      callDirector: async () => ({
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: ["The same experiment continues."],
      }),
      now: (() => {
        let value = 1;
        return () => ++value;
      })(),
    });

    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.setChannel("voice");
    await manager.submitVoiceTranscript("I am testing the boundary.");
    const before = manager.getSnapshot();
    const boardBefore = board.getState().appendLog;

    manager.degradeToText("deliberate test cut");
    const afterCut = manager.getSnapshot();
    expect(afterCut.channel).toBe("fallback");
    expect(board.getState().appendLog).toEqual(boardBefore);
    expect(afterCut.declaredBenches).toEqual(before.declaredBenches);
    expect(afterCut.predictions).toEqual(before.predictions);
    expect(afterCut.conversation.slice(0, before.conversation.length)).toEqual(
      before.conversation,
    );

    manager.setChannel("voice");
    expect(manager.getSnapshot().channel).toBe("voice");
    expect(
      manager
        .getSnapshot()
        .errors.some((error) => error.message.startsWith("Voice fallback:")),
    ).toBe(false);
    manager.setChannel("fallback");

    await manager.submitText("Continue by keyboard.");
    const afterKeyboard = manager.getSnapshot();
    expect(afterKeyboard.channel).toBe("fallback");
    expect(afterKeyboard.conversation).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          role: "student",
          text: "Continue by keyboard.",
        }),
        expect.objectContaining({
          role: "director",
          text: "The same experiment continues.",
        }),
      ]),
    );
    expect(board.getState().appendLog).toEqual(boardBefore);
  });
});
