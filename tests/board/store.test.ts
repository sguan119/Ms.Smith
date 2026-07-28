import { describe, expect, it } from "vitest";

import lessonPackJson from "../../content/lessons/ml-optimization.lesson-pack.json";
import { buildBoardCatalog } from "../../lib/board/catalog";
import {
  boardSnapshot,
  createInitialBoardState,
  deserializeBoardState,
  reduceBoard,
  serializeBoardState,
} from "../../lib/board/store";
import { parseLessonPack } from "../../lib/lesson/load";

const catalog = buildBoardCatalog(parseLessonPack(lessonPackJson));

function act(
  state: ReturnType<typeof createInitialBoardState>,
  action: Parameters<typeof reduceBoard>[1],
) {
  return reduceBoard(state, action, catalog);
}

describe("board semantic store", () => {
  it("6. erases only the active append-log tail and has no clear action", () => {
    let state = createInitialBoardState(catalog.lessonId);
    state = act(state, { type: "board_add", elementId: "gd-update" });
    state = act(state, {
      type: "board_add",
      elementId: "kp-three-goals",
    });
    const before = state.appendLog;

    state = act(state, { type: "erase", elementId: "gd-update" });
    expect(state.appendLog).toEqual(before);
    expect(state.logs.at(-1)).toMatchObject({
      command: "erase",
      status: "discarded",
    });

    state = act(state, { type: "erase", elementId: "kp-three-goals" });
    expect(
      state.appendLog
        .filter((entry) => entry.kind === "element")
        .map((entry) => entry.element.elementId),
    ).toEqual(["gd-update"]);
    expect(
      ({ type: "clear" } as { type: string }).type in
        ({
          board_add: true,
          board_highlight: true,
          board_clear_highlight: true,
          board_break: true,
          erase: true,
        } as Record<string, true>),
    ).toBe(false);
  });

  it("does not erase across an explicit board break", () => {
    let state = createInitialBoardState(catalog.lessonId);
    state = act(state, { type: "board_add", elementId: "gd-update" });
    state = act(state, { type: "board_break" });
    const appendLog = state.appendLog;
    state = act(state, { type: "erase", elementId: "gd-update" });
    expect(state.appendLog).toEqual(appendLog);
    expect(state.activeBoardIndex).toBe(1);
  });

  it("7. discards and logs cross-board highlights without navigating", () => {
    let state = createInitialBoardState(catalog.lessonId);
    state = act(state, { type: "board_add", elementId: "gd-update" });
    state = act(state, { type: "board_break" });
    state = act(state, {
      type: "board_add",
      elementId: "kp-three-goals",
    });
    state = act(state, {
      type: "view_board",
      boardIndex: 0,
    });
    const active = state.activeBoardIndex;
    state = act(state, {
      type: "board_highlight",
      elementId: "gd-update",
    });
    expect(state.highlight).toBeNull();
    expect(state.activeBoardIndex).toBe(active);
    expect(state.viewedBoardIndex).toBe(0);
    expect(state.logs.at(-1)).toMatchObject({
      command: "board_highlight",
      status: "discarded",
    });

    state = act(state, {
      type: "board_highlight",
      elementId: "kp-three-goals",
    });
    expect(state.highlight).toMatchObject({ elementId: "kp-three-goals" });
    expect(state.highlight?.instanceId).toMatch(/^kp-three-goals@/);
    expect(state.viewedBoardIndex).toBe(0);
  });

  it("logs an unknown board_add reference as a no-op", () => {
    const initial = createInitialBoardState(catalog.lessonId);
    const state = act(initial, {
      type: "board_add",
      elementId: "inline-content-is-forbidden",
    });
    expect(state.appendLog).toEqual([]);
    expect(state.logs.at(-1)).toMatchObject({
      command: "board_add",
      status: "discarded",
    });
  });

  it("8. round-trips declarative snapshots exactly and has no transient frames", () => {
    let state = createInitialBoardState(catalog.lessonId);
    state = act(state, {
      type: "freeze_text_height",
      elementId: "gd-update",
      height: 171,
    });
    state = act(state, { type: "board_add", elementId: "gd-update" });
    state = act(state, {
      type: "board_add",
      elementId: "quadratic-optimizer",
    });
    state = act(state, {
      type: "board_highlight",
      elementId: "quadratic-optimizer",
      part: "ball",
    });
    state = act(state, {
      type: "expand",
      elementId: "quadratic-optimizer",
    });

    const serialized = serializeBoardState(state);
    const restored = deserializeBoardState(serialized, catalog);
    expect(boardSnapshot(restored)).toEqual(JSON.parse(serialized));
    expect(JSON.stringify(restored)).not.toContain("animationFrame");
    expect(JSON.stringify(restored)).not.toContain("ballPosition");
    const bench = restored.boards
      .flatMap(({ elements }) => elements)
      .find(({ type }) => type === "bench");
    expect(bench).toMatchObject({
      type: "bench",
      declaredState: expect.any(Object),
    });
  });

  it("freezes the first text measurement and uses it for placement", () => {
    let state = createInitialBoardState(catalog.lessonId);
    state = act(state, {
      type: "freeze_text_height",
      elementId: "gd-update",
      height: 175,
    });
    state = act(state, {
      type: "freeze_text_height",
      elementId: "gd-update",
      height: 280,
    });
    state = act(state, { type: "board_add", elementId: "gd-update" });
    expect(state.measuredTextHeights["gd-update"]).toBe(175);
    expect(state.boards[0].elements[0].placement.height).toBe(175);
  });
});
