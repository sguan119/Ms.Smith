// The video borrows the classroom's palette and geometry so the two read as the
// same room. Board numbers mirror lib/board/layout.ts; colours mirror
// lib/board/render/board.module.css.

// The faces loaded in fonts.ts, with the same fallbacks the classroom uses.
export const SANS = '"IBM Plex Sans", sans-serif';
export const SERIF = '"IBM Plex Serif", Georgia, serif';
export const MONO = '"IBM Plex Mono", "Cascadia Mono", monospace';

export const INK = "#1b241f";
export const MUTED = "#66726c";

/** Virtual board coordinates, identical to the product's. */
export const COLUMN_WIDTH = 423;
export const COLUMN_GAP = 18;
export const ELEMENT_GAP = 16;
export const BOARD_WIDTH = COLUMN_WIDTH * 2 + COLUMN_GAP; // 864
export const BOARD_HEIGHT = 600;

/** Wooden frame, drawn as a border so it scales with the board. */
export const BOARD_BORDER = 10;
export const BOARD_BORDER_BOTTOM = 16;

/** Board placement inside the 1920x1080 frame. */
export const BOARD_SCALE = 1.34;
export const BOARD_TOP = 30;
export const BOARD_LEFT = Math.round(
  (1920 - (BOARD_WIDTH + BOARD_BORDER * 2) * BOARD_SCALE) / 2,
);

/** Where the orb sits before and after it hands the room over to the board. */
export const ORB_CENTER = { x: 960, y: 468, radius: 174 };
export const ORB_CORNER = { x: 1736, y: 748, radius: 84 };
