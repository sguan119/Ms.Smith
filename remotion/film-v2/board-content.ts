import { INTRO_CARDS, type Card } from "../stage/cards";
import { BENCH_SIZE } from "./BenchPanel";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  COLUMN_GAP,
  COLUMN_WIDTH,
  ELEMENT_GAP,
} from "./theme";

// What Ms. Smith puts on the board during the recap. The cards are the same
// ml-optimization lesson-pack content the intro film uses, minus the predict
// card — the bench needs the top of the right column, and in the product the
// bench arrives as a portal slot exactly like this.

export type BoardItem = {
  id: string;
  column: "left" | "right";
  top: number;
  height: number;
  card?: Card;
  /** The bench's portal slot: a dashed hole in the board the bench mounts into. */
  bench?: true;
};

const pick = (id: string): Card => {
  const found = INTRO_CARDS.find((card) => card.id === id);
  if (!found) throw new Error(`film-v2: no lesson card "${id}"`);
  return found;
};

/** The same newspaper flow as lib/board/layout.ts: fill left, then right. */
const flow = (
  column: "left" | "right",
  entries: { id: string; height: number; card?: Card; bench?: true }[],
): BoardItem[] => {
  let top = 0;
  return entries.map((entry) => {
    const item = { ...entry, column, top } as BoardItem;
    top += entry.height + ELEMENT_GAP;
    if (top > BOARD_HEIGHT + ELEMENT_GAP) {
      throw new Error(`film-v2: ${column} column overflows the board`);
    }
    return item;
  });
};

/**
 * The bench's collapsed footprint, and therefore where `expand` grows from. Its
 * height is the panel's own aspect at column width, so the collapsed bench fills
 * its slot exactly and the expansion is a pure scale.
 */
export const BENCH_SLOT = {
  left: COLUMN_WIDTH + COLUMN_GAP,
  top: 0,
  width: COLUMN_WIDTH,
  height: Math.round((BENCH_SIZE.height * COLUMN_WIDTH) / BENCH_SIZE.width),
} as const;

/** Where the bench sits once expanded: centred on the board. */
export const BENCH_EXPANDED = {
  left: Math.round((BOARD_WIDTH - BENCH_SIZE.width) / 2),
  top: Math.round((BOARD_HEIGHT - BENCH_SIZE.height) / 2),
} as const;

export const BOARD_ITEMS: BoardItem[] = [
  ...flow("left", [
    { id: "phenomenon", height: 120, card: pick("phenomenon") },
    { id: "update", height: 118, card: pick("update") },
    { id: "eigen", height: 118, card: pick("eigen") },
    { id: "canyon", height: 186, card: pick("canyon") },
  ]),
  ...flow("right", [
    { id: "bench", height: BENCH_SLOT.height, bench: true },
    { id: "stability", height: 104, card: pick("stability") },
    { id: "takeaway", height: 152, card: pick("takeaway") },
  ]),
];

/** Landing order is packing order, which is what board_add produces. */
export const BOARD_ORDER = BOARD_ITEMS.map((item) => item.id);

export const itemLeft = (item: BoardItem) =>
  item.column === "left" ? 0 : COLUMN_WIDTH + COLUMN_GAP;
