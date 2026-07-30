import type { TimedBeat } from "../types";

// Every staging move is cued off the script rather than off hard frame numbers,
// so re-timing narration.json (or generating real voiceover, which replaces the
// fallback lengths with measured ones) re-times the room with it.

export const BOARD_IN_FRAMES = 36;
export const FLIGHT_FRAMES = 44;
/** Gap between two cards landing on the board. */
export const CARD_STAGGER = 22;
export const CARD_IN_FRAMES = 18;

export type Marks = {
  /** Board starts fading up behind the orb. */
  boardIn: number;
  /** Orb leaves centre stage for the corner. */
  flight: number;
  /** First card lands. */
  cardsIn: number;
};

export const stageMarks = (timeline: TimedBeat[]): Marks => {
  const podium = timeline.find((beat) => beat.scene === "podium");
  const board = timeline.find((beat) => beat.scene === "board");

  // The board arrives in the silence *after* "this is my podium", never under
  // the caption — dark text over a fading chalkboard is unreadable.
  const boardIn = podium ? podium.from + podium.spokenInFrames + 6 : 0;

  return {
    boardIn,
    flight: boardIn + 10,
    cardsIn: board ? board.from + 24 : boardIn + 90,
  };
};
