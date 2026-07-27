import type { Box, Column, Placement } from "./types";

export const BOARD_HEIGHT = 600;
export const COLUMN_WIDTH = 416;
export const ELEMENT_GAP = 16;
export const COLUMN_GAP = 32;
export const BOARD_WIDTH = COLUMN_WIDTH * 2 + COLUMN_GAP;

export type PackedLayout = {
  placements: Placement[];
  activeBoard: number;
  boardCount: number;
};

function isBoardBreak(box: Box): box is Extract<Box, { kind: "board_break" }> {
  return box.kind === "board_break";
}

/**
 * Deterministic newspaper-flow packing in virtual board coordinates.
 * The only board transitions are right-column overflow and a board_break box.
 */
export function packDetailed(
  boxes: Box[],
  boardHeight = BOARD_HEIGHT,
  elementGap = ELEMENT_GAP,
): PackedLayout {
  if (!Number.isFinite(boardHeight) || boardHeight <= 0) {
    throw new RangeError("boardHeight must be a positive finite number");
  }
  if (!Number.isFinite(elementGap) || elementGap < 0) {
    throw new RangeError("elementGap must be a non-negative finite number");
  }

  const placements: Placement[] = [];
  const ids = new Set<string>();
  let board = 0;
  let column: Column = "left";
  let top = 0;

  for (const box of boxes) {
    if (ids.has(box.id)) {
      throw new Error(`duplicate box id: ${box.id}`);
    }
    ids.add(box.id);

    if (isBoardBreak(box)) {
      board += 1;
      column = "left";
      top = 0;
      continue;
    }

    if (!Number.isFinite(box.height) || box.height <= 0) {
      throw new RangeError(`box ${box.id} has an invalid height`);
    }
    if (box.height > boardHeight) {
      throw new RangeError(`box ${box.id} is taller than the board`);
    }

    if (top > 0 && top + box.height > boardHeight) {
      if (column === "left") {
        column = "right";
      } else {
        board += 1;
        column = "left";
      }
      top = 0;
    }

    placements.push({
      id: box.id,
      board,
      column,
      top,
      height: box.height,
    });
    top += box.height + elementGap;
  }

  return {
    placements,
    activeBoard: board,
    boardCount: board + 1,
  };
}

export function pack(
  boxes: Box[],
  boardHeight = BOARD_HEIGHT,
  elementGap = ELEMENT_GAP,
): Placement[] {
  return packDetailed(boxes, boardHeight, elementGap).placements;
}
