import fs from "node:fs";

import { describe, expect, it, vi } from "vitest";

import lessonPackJson from "@/content/lessons/ml-optimization.lesson-pack.json";
import { FakeActorSession } from "@/lib/actor/fake-session";
import { buildBoardCatalog } from "@/lib/board/catalog";
import { createBoardStore } from "@/lib/board/store";
import { lessonPackSchema } from "@/lib/lesson/types";
import {
  NORMAL_OPENING_LINE,
  StageManager,
} from "@/lib/sm/stage-manager";

const pack = lessonPackSchema.parse(lessonPackJson);
const catalog = buildBoardCatalog(pack);

function setupManager() {
  const boardStore = createBoardStore(catalog);
  const callDirector = vi.fn(async () => ({
    beatId: "beat-round-bowl",
    toolCalls: [],
    conclusions: ["deterministic response"],
  }));
  const manager = new StageManager({
    pack,
    catalog,
    boardStore,
    callDirector,
    mode: "test",
  });
  return { boardStore, callDirector, manager };
}

describe("M/N fake-Actor walkthrough contracts", () => {
  it("starts a fake normal class with objectives and the first beat, not the demo script", () => {
    const boardStore = createBoardStore(catalog);
    const manager = new StageManager({
      pack,
      catalog,
      boardStore,
      callDirector: async () => ({
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: [],
      }),
      mode: "normal",
    });

    expect(manager.startNormalOpening()).toBe(true);
    const snapshot = manager.getSnapshot();
    expect(snapshot.currentBeatId).toBe("beat-round-bowl");
    expect(snapshot.conversation[0]?.text).toBe(NORMAL_OPENING_LINE);
    expect(snapshot.conversation[0]?.text).not.toMatch(/hackathon|demo/i);
    expect(
      boardStore
        .getState()
        .boards.flatMap((board) => board.elements)
        .some((element) => element.elementId === "quadratic-optimizer"),
    ).toBe(true);
    expect(manager.startNormalOpening()).toBe(false);
  });

  it("keeps challenge ids unique while still allowing ordinary board instances", () => {
    const { boardStore, manager } = setupManager();

    expect(
      manager.executeTool("board_add", { elementId: "ch-canyon-wall" }).ok,
    ).toBe(true);
    expect(
      manager.executeTool("board_add", { elementId: "ch-canyon-wall" }).ok,
    ).toBe(false);
    expect(manager.executeTool("board_add", { elementId: "gd-update" }).ok).toBe(
      true,
    );
    expect(manager.executeTool("board_add", { elementId: "gd-update" }).ok).toBe(
      true,
    );

    const elements = boardStore
      .getState()
      .boards.flatMap((board) => board.elements);
    expect(
      elements.filter((element) => element.elementId === "ch-canyon-wall"),
    ).toHaveLength(1);
    expect(
      elements.filter((element) => element.elementId === "gd-update"),
    ).toHaveLength(2);
  });

  it("provides a zero-network fake transport for the demo route", () => {
    const pageSource = fs.readFileSync("app/page.tsx", "utf8");
    const homeEntrySource = fs.readFileSync("app/HomeEntry.tsx", "utf8");
    const normalPageSource = fs.readFileSync(
      "app/(classroom)/classroom/page.tsx",
      "utf8",
    );
    const classroomSource = fs.readFileSync(
      "app/(classroom)/ClassroomBoard.tsx",
      "utf8",
    );

    expect(pageSource).toContain('params.test === "e2e"');
    expect(pageSource).toContain("<HomeEntry testTransport={testTransport} />");
    expect(homeEntrySource).toContain(
      'router.push(testTransport ? "/classroom?test=e2e" : "/classroom")',
    );
    expect(pageSource).toContain("testTransport={testTransport}");
    expect(normalPageSource).toContain('mode="normal"');
    expect(normalPageSource).toContain("testTransport={testTransport}");
    expect(normalPageSource).toContain('params.director === "live"');
    expect(normalPageSource).toContain(
      "liveDirectorTest={liveDirectorTest}",
    );
    expect(classroomSource).toContain(
      "liveDirectorTest\n            ? liveDirector",
    );
    expect(classroomSource).toContain(
      'mode === "test" || testTransport',
    );
    expect(classroomSource).toContain(
      '`${CLASS_SNAPSHOT_KEY}:${mode}${testTransport ? ":test" : ""}`',
    );
    expect(classroomSource).toContain(
      "window.localStorage.removeItem(persistenceKey)",
    );
    expect(classroomSource).toContain("Demo opening verbatim:");
    expect(classroomSource).toContain("Fake Actor network calls:");
    expect(classroomSource).toContain(
      "onChallengeVerdict={(challengeId) =>\n            manager.evaluateChallenge(challengeId)",
    );

    const actor = new FakeActorSession({});
    expect(actor.networkCalls).toBe(0);
  });

  it("exhausts a failed challenge after three pure predicate attempts", () => {
    const { boardStore, callDirector, manager } = setupManager();
    expect(
      manager.executeTool("board_add", { elementId: "quadratic-optimizer" }).ok,
    ).toBe(true);
    expect(
      manager.executeTool("bench_preset", {
        benchId: "quadratic-optimizer",
        presetId: "knife-edge",
      }).ok,
    ).toBe(true);
    expect(
      manager.executeTool("board_add", { elementId: "ch-find-max-eta" }).ok,
    ).toBe(true);
    expect(manager.recordChallengePrediction("ch-find-max-eta", 0)).toBe(true);
    expect(
      manager.executeTool("bench_set_state", {
        benchId: "quadratic-optimizer",
        patch: { eta: 1.1 },
      }).ok,
    ).toBe(true);

    expect(manager.evaluateChallenge("ch-find-max-eta")).toBe("fail");
    expect(manager.evaluateChallenge("ch-find-max-eta")).toBe("fail");
    expect(manager.evaluateChallenge("ch-find-max-eta")).toBe("fail");
    expect(manager.evaluateChallenge("ch-find-max-eta")).toBeNull();
    expect(manager.recordChallengePrediction("ch-find-max-eta", 1)).toBe(false);

    const challenge = boardStore
      .getState()
      .boards.flatMap((board) => board.elements)
      .find((element) => element.elementId === "ch-find-max-eta");
    expect(challenge).toMatchObject({
      type: "challenge",
      selectedOption: 0,
      verdictResult: "fail",
      attemptsUsed: 3,
    });
    expect(callDirector).not.toHaveBeenCalled();
    expect(
      manager
        .getSnapshot()
        .executionHistory.filter(
          (entry) =>
            entry.kind === "verdict" &&
            entry.name === "ch-find-max-eta" &&
            entry.status === "recorded",
        ),
    ).toHaveLength(3);
    expect(manager.getSnapshot().executionHistory.at(-1)).toMatchObject({
      kind: "prediction",
      status: "rejected",
      detail: "challenge submissions are closed",
    });
  });

  it("does not consume another challenge attempt when a failed card restores", () => {
    const { boardStore, manager } = setupManager();
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.executeTool("bench_preset", {
      benchId: "quadratic-optimizer",
      presetId: "knife-edge",
    });
    manager.executeTool("board_add", { elementId: "ch-find-max-eta" });
    manager.recordChallengePrediction("ch-find-max-eta", 0);
    manager.executeTool("bench_set_state", {
      benchId: "quadratic-optimizer",
      patch: { eta: 1.1 },
    });
    expect(manager.evaluateChallenge("ch-find-max-eta")).toBe("fail");

    expect(manager.evaluateVisibleChallenges("quadratic-optimizer")).toEqual([]);
    const challenge = boardStore
      .getState()
      .boards.flatMap((board) => board.elements)
      .find((element) => element.elementId === "ch-find-max-eta");
    expect(challenge).toMatchObject({ attemptsUsed: 1, verdictResult: "fail" });
  });

  it("keeps append-only board geometry and recipes unchanged by random fiddling", () => {
    const { boardStore, manager } = setupManager();
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.executeTool("board_add", { elementId: "gd-update" });
    const before = boardStore
      .getState()
      .boards.flatMap((board) => board.elements)
      .map(({ elementId, height, placement }) => ({
        elementId,
        height,
        placement,
      }));

    for (const eta of [0.05, 1.2, 0.2, 0.95, 0.08]) {
      manager.executeTool("bench_set_state", {
        benchId: "quadratic-optimizer",
        patch: { eta },
      });
    }

    const after = boardStore
      .getState()
      .boards.flatMap((board) => board.elements)
      .map(({ elementId, height, placement }) => ({
        elementId,
        height,
        placement,
      }));
    expect(after).toEqual(before);
    expect(manager.getSnapshot().recipes).toHaveLength(0);
    expect(manager.getSnapshot().realtimeNetworkCalls).toBe(0);
  });

  it("allows a revisited historical bench to expand without relaxing highlights", () => {
    const { boardStore, manager } = setupManager();
    manager.executeTool("board_add", { elementId: "quadratic-optimizer" });
    manager.executeTool("board_break", {});
    manager.executeTool("board_add", { elementId: "gd-update" });
    boardStore.getState().viewBoard(0);

    expect(
      manager.executeTool("expand", { elementId: "quadratic-optimizer" }).ok,
    ).toBe(true);
    expect(boardStore.getState().expandedElementId).toBe("quadratic-optimizer");
    expect(
      manager.executeTool("board_highlight", {
        elementId: "quadratic-optimizer",
      }).ok,
    ).toBe(false);
    expect(boardStore.getState().highlight).toBeNull();
  });

  it("discards and logs a highlight when append-only packing advances the board", () => {
    const { boardStore, manager } = setupManager();
    manager.executeTool("board_add", { elementId: "gd-update" });
    manager.executeTool("board_highlight", { elementId: "gd-update" });
    manager.executeTool("board_break", {});
    expect(boardStore.getState().highlight).toBeNull();

    manager.executeTool("board_add", { elementId: "eigen-update" });
    manager.executeTool("board_highlight", { elementId: "eigen-update" });
    for (const elementId of [
      "stability",
      "condition-number",
      "fig-condition-number",
      "ch-canyon-wall",
    ]) {
      manager.executeTool("board_add", { elementId });
    }
    expect(boardStore.getState().highlight).toBeNull();
    expect(
      boardStore
        .getState()
        .logs.some((entry) =>
          entry.detail.includes("discarded historical highlight eigen-update"),
        ),
    ).toBe(true);
  });
});
