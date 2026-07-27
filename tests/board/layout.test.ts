import { describe, expect, it } from "vitest";

import {
  BOARD_HEIGHT,
  ELEMENT_GAP,
  pack,
} from "../../lib/board/layout";
import type { Box, Placement } from "../../lib/board/types";

function random(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x1_0000_0000;
  };
}

function randomBoxes(seed: number, length: number): Box[] {
  const next = random(seed);
  return Array.from({ length }, (_, index) => ({
    id: `s${seed}-${index}`,
    height: 34 + Math.floor(next() * 330),
  }));
}

function assertNoOverlap(placements: Placement[]) {
  for (let left = 0; left < placements.length; left += 1) {
    for (let right = left + 1; right < placements.length; right += 1) {
      const a = placements[left];
      const b = placements[right];
      if (a.board !== b.board || a.column !== b.column) continue;
      expect(
        a.top + a.height <= b.top || b.top + b.height <= a.top,
        `${a.id} overlaps ${b.id}`,
      ).toBe(true);
    }
  }
}

describe("newspaper-flow packer", () => {
  it("1. is prefix-monotonic for randomized command sequences (R1)", () => {
    for (let seed = 1; seed <= 80; seed += 1) {
      const boxes = randomBoxes(seed, 45);
      let previous: Placement[] = [];
      for (let length = 1; length <= boxes.length; length += 1) {
        const current = pack(boxes.slice(0, length));
        expect(current.slice(0, previous.length)).toEqual(previous);
        previous = current;
      }
    }
  });

  it("2. has no overlap and no overflow for randomized sizes (R2, R3)", () => {
    for (let seed = 90; seed < 190; seed += 1) {
      const placements = pack(randomBoxes(seed, 70));
      assertNoOverlap(placements);
      for (const placement of placements) {
        expect(placement.top).toBeGreaterThanOrEqual(0);
        expect(placement.top + placement.height).toBeLessThanOrEqual(
          BOARD_HEIGHT,
        );
      }
    }
  });

  it("3. preserves arrival order in left-then-right reading order (R4)", () => {
    for (let seed = 200; seed < 240; seed += 1) {
      const boxes = randomBoxes(seed, 50);
      const placements = pack(boxes);
      const boards = new Set(placements.map(({ board }) => board));
      for (const board of boards) {
        const arrival = placements
          .filter((placement) => placement.board === board)
          .map(({ id }) => id);
        const reading = (["left", "right"] as const).flatMap((column) =>
          placements
            .filter(
              (placement) =>
                placement.board === board && placement.column === column,
            )
            .sort((a, b) => a.top - b.top)
            .map(({ id }) => id),
        );
        expect(reading).toEqual(arrival);
      }
    }
  });

  it("4. uses only right overflow or explicit board_break for new boards (R5)", () => {
    const leftOverflow = pack([
      { id: "a", height: 400 },
      { id: "b", height: 250 },
    ]);
    expect(leftOverflow[1]).toMatchObject({
      board: 0,
      column: "right",
      top: 0,
    });

    const rightOverflow = pack([
      { id: "a", height: 400 },
      { id: "b", height: 400 },
      { id: "c", height: 250 },
    ]);
    expect(rightOverflow[2]).toMatchObject({
      board: 1,
      column: "left",
      top: 0,
    });

    const explicit = pack([
      { id: "a", height: 20 },
      { id: "topic", kind: "board_break" },
      { id: "b", height: 20 },
    ]);
    expect(explicit[1]).toMatchObject({
      board: 1,
      column: "left",
      top: 0,
    });
  });

  it("5. fills columns sequentially without backfill", () => {
    const placements = pack([
      { id: "a", height: 260 },
      { id: "b", height: 260 },
      { id: "c", height: 100 },
      { id: "d", height: 180 },
      { id: "e", height: 330 },
    ]);
    expect(placements).toEqual([
      { id: "a", board: 0, column: "left", top: 0, height: 260 },
      {
        id: "b",
        board: 0,
        column: "left",
        top: 260 + ELEMENT_GAP,
        height: 260,
      },
      { id: "c", board: 0, column: "right", top: 0, height: 100 },
      {
        id: "d",
        board: 0,
        column: "right",
        top: 100 + ELEMENT_GAP,
        height: 180,
      },
      { id: "e", board: 1, column: "left", top: 0, height: 330 },
    ]);
  });

  it("rejects boxes that cannot obey no-overflow", () => {
    expect(() => pack([{ id: "too-tall", height: BOARD_HEIGHT + 1 }])).toThrow(
      RangeError,
    );
    expect(() => pack([{ id: "zero", height: 0 }])).toThrow(RangeError);
  });
});
