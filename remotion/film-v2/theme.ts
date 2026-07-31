// The film is shot inside a virtual copy of the product, so the geometry below
// mirrors app/(classroom)/classroom.module.css and lib/board/render exactly:
// a 1440x900 "plate" with a 112px thumbnail rail, a 284px transcript rail, a
// 68px header and a 166px conversation strip. The camera (see camera.ts) is the
// only thing that maps the plate into the 1920x1080 frame, which is what lets
// Act 5 pull out of the room without re-laying anything out.

export const PLATE = { width: 1440, height: 900 } as const;

export const RAIL_LEFT = 112;
export const RAIL_RIGHT = 284;
export const HEADER_HEIGHT = 68;
export const CONVO_HEIGHT = 166;

/** The board column spans the thumbnail rail and the main column, as in the product. */
export const BOARD_COLUMN = {
  left: 0,
  top: HEADER_HEIGHT,
  width: PLATE.width - RAIL_RIGHT, // 1156
  height: PLATE.height - HEADER_HEIGHT - CONVO_HEIGHT, // 666
} as const;

/** Virtual board coordinates — identical to lib/board/layout.ts. */
export const COLUMN_WIDTH = 423;
export const COLUMN_GAP = 18;
export const ELEMENT_GAP = 16;
export const BOARD_WIDTH = COLUMN_WIDTH * 2 + COLUMN_GAP; // 864
export const BOARD_HEIGHT = 600;
export const BOARD_BORDER = 10;
export const BOARD_BORDER_BOTTOM = 16;

/**
 * The board deck, placed inside the board frame the way the product's viewport
 * fitter places it: centred in the 1044x666 frame at the largest scale that
 * fits the wooden border.
 */
export const BOARD_SCALE = 1.05;
const DECK_WIDTH = (BOARD_WIDTH + BOARD_BORDER * 2) * BOARD_SCALE;
const DECK_HEIGHT =
  (BOARD_HEIGHT + BOARD_BORDER + BOARD_BORDER_BOTTOM) * BOARD_SCALE;
export const BOARD_FRAME = {
  left: RAIL_LEFT + (BOARD_COLUMN.width - RAIL_LEFT - DECK_WIDTH) / 2,
  top: BOARD_COLUMN.top + (BOARD_COLUMN.height - DECK_HEIGHT) / 2,
  width: DECK_WIDTH,
  height: DECK_HEIGHT,
} as const;

/** Board-space → plate-space, for anything that has to point at a card. */
export const boardToPlate = (x: number, y: number) => ({
  x: BOARD_FRAME.left + (BOARD_BORDER + x) * BOARD_SCALE,
  y: BOARD_FRAME.top + (BOARD_BORDER + y) * BOARD_SCALE,
});

/** Where the orb condenses out of the chalk dust, and where it lives after. */
export const ORB_FORM = { x: 706, y: 452, radius: 122 } as const;
export const ORB_HOME = { x: 1046, y: 806, radius: 54 } as const;

/** The self-view window, video-call style, in the conversation strip. */
export const MEMOJI = { x: 186, y: 806, radius: 44 } as const;

// --- palette, borrowed from the classroom -----------------------------------

export const PAPER = "#efece6";
export const PAPER_DEEP = "#e7e3db";
export const INK = "#1b1917";
export const MUTED = "#8b857c";
export const ORANGE = "#c25a1f";
export const GREEN = "#1f7a63";
export const BOARD_GREEN = "#2b3832";
export const BOARD_FRAME_WOOD = "#7d5c37";
export const CHALK = "#f7f4e9";
export const CONVO_NAVY = "#1d3243";
export const CONVO_TAN = "#c99a6e";
export const BENCH_BLUE = "#2f5d8a";
export const BENCH_PANEL = "#faf8f4";

/**
 * The wall of the room the classroom stands in: painted plaster, not a void.
 * The only black in the film is the first two and a half seconds, and that black
 * is Sam's eyelids (see EyelidWipe) rather than the wall.
 *
 * Warmer and several steps darker than PAPER on purpose. The plate is a lit
 * screen and the wall is a surface light falls on, so if they sit at the same
 * value the app stops reading as a thing in a room and the shot goes flat.
 */
export const WALL = "#cdbfa8";
/** Where the light off the plate falls on it. */
export const WALL_LIT = "#e8dcc6";
/** Below the wall line, out of the light. */
export const WALL_DEEP = "#7f7160";

/** Ms. Smith is the orb, so her cursor and her ripples carry the orb's violet. */
export const MS_SMITH_COLOR = "#6257e6";
/** You are the bench, so your cursor carries the bench's orange. */
export const YOU_COLOR = ORANGE;

export const SANS = '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif';
export const SERIF = '"IBM Plex Serif", Georgia, serif';
export const MONO = '"IBM Plex Mono", "Cascadia Mono", monospace';
