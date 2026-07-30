import { benchStateAt, etaSliderProgress } from "./bench";
import { benchToPlate } from "./bench-layout";
import { BENCH_ANCHORS, etaThumbAt } from "./BenchPanel";
import { BOARD_ITEMS, itemLeft } from "./board-content";
import { CUES } from "./cues";
import {
  MS_SMITH_COLOR,
  boardToPlate,
  COLUMN_WIDTH,
  MONO,
  ORB_HOME,
  PLATE,
  YOU_COLOR,
} from "./theme";
import { EASE_IN_OUT, EASE_OUT, impulse, ramp } from "./timing";

// Two cursors, each with a name flag, exactly as a shared board looks when two
// people are on it. Hers is the orb's violet, yours is the bench's orange, so
// the frame always says who did the last thing without a word of narration.

type Point = { x: number; y: number };

/**
 * A move: leave wherever you were and arrive at (x, y) by `end`. Between moves
 * the cursor holds. `follow` lets a move track something that is still moving,
 * which is how a hand stays on a slider thumb it is dragging.
 */
type Move = {
  start: number;
  end: number;
  to: Point | ((t: number) => Point);
  easing?: (value: number) => number;
};

const resolve = (to: Move["to"], t: number) =>
  typeof to === "function" ? to(t) : to;

const cursorAt = (initial: Point, moves: Move[], t: number): Point => {
  let position = initial;
  for (const move of moves) {
    if (t >= move.end) {
      position = resolve(move.to, t);
      continue;
    }
    if (t <= move.start) return position;
    const k = (move.easing ?? EASE_IN_OUT)(
      (t - move.start) / (move.end - move.start),
    );
    const target = resolve(move.to, t);
    return {
      x: position.x + (target.x - position.x) * k,
      y: position.y + (target.y - position.y) * k,
    };
  }
  return position;
};

/** A cursor is never perfectly still; this is the hand, not the mouse. */
const drift = (t: number, seed: number): Point => ({
  x: Math.sin(t * 0.83 + seed) * 1.8 + Math.sin(t * 1.71 + seed * 2) * 0.9,
  y: Math.cos(t * 0.67 + seed * 1.3) * 1.5 + Math.sin(t * 1.43 + seed) * 0.8,
});

/** Where the eta thumb is on the plate right now — the drag target. */
const etaThumbOnPlate = (t: number) => {
  const thumb = etaThumbAt(etaSliderProgress(benchStateAt(t).eta));
  return benchToPlate(t, thumb.x, thumb.y);
};

const runButtonOnPlate = (t: number) =>
  benchToPlate(t, BENCH_ANCHORS.runButton.x, BENCH_ANCHORS.runButton.y);

/** A point just off a card's top-left, the way you point at something. */
const cardPoint = (index: number) => {
  const item = BOARD_ITEMS[index];
  return boardToPlate(
    itemLeft(item) + COLUMN_WIDTH * 0.62,
    item.top + item.height * 0.42,
  );
};

const MS_SMITH_PARK: Point = { x: ORB_HOME.x - 84, y: ORB_HOME.y - 72 };
/** Your cursor idles low on your side of the board, out of her way. */
const YOU_PARK: Point = { x: 388, y: 704 };

const msSmithMoves: Move[] = [
  // the recap: she points at each card as it lands
  ...BOARD_ITEMS.map((_, index) => {
    const lands = CUES.cardsFrom + index * CUES.cardStagger;
    return {
      start: lands - 0.42,
      end: lands + 0.1,
      to: cardPoint(index),
      easing: EASE_OUT,
    };
  }),
  // the bench: click to expand
  {
    start: CUES.msSmithToBench[0],
    end: CUES.msSmithToBench[1],
    to: (t: number) =>
      benchToPlate(
        Math.min(t, CUES.expandClick),
        BENCH_ANCHORS.centre.x,
        BENCH_ANCHORS.centre.y,
      ),
  },
  // run the canyon
  { start: CUES.msSmithToRun1[0], end: CUES.msSmithToRun1[1], to: runButtonOnPlate },
  // push eta up, talking while dragging
  { start: CUES.msSmithToEta[0], end: CUES.msSmithToEta[1], to: etaThumbOnPlate },
  {
    start: CUES.etaDragMove[0],
    end: CUES.etaDragMove[1],
    to: etaThumbOnPlate,
    easing: (value: number) => value,
  },
  { start: CUES.runClick2 - 0.55, end: CUES.runClick2 - 0.05, to: runButtonOnPlate },
  // hand the board over
  { start: CUES.msSmithRetreat[0], end: CUES.msSmithRetreat[1], to: MS_SMITH_PARK },
  // the rescue
  {
    start: CUES.presetOpen - 0.7,
    end: CUES.presetOpen - 0.05,
    to: (t: number) =>
      benchToPlate(t, BENCH_ANCHORS.presetPill.x, BENCH_ANCHORS.presetPill.y),
  },
  {
    start: CUES.presetPick - 0.5,
    end: CUES.presetPick,
    to: (t: number) =>
      benchToPlate(t, BENCH_ANCHORS.presetOption.x, BENCH_ANCHORS.presetOption.y),
  },
  { start: CUES.runClick4 - 0.6, end: CUES.runClick4 - 0.05, to: runButtonOnPlate },
  { start: CUES.runClick4 + 0.4, end: CUES.runClick4 + 1.5, to: MS_SMITH_PARK },
];

const youMoves: Move[] = [
  { start: CUES.youToEta[0], end: CUES.youToEta[1], to: etaThumbOnPlate },
  {
    start: CUES.youDragA[0],
    end: CUES.youDragA[1],
    to: etaThumbOnPlate,
    easing: (value: number) => value,
  },
  {
    start: CUES.youDragB[0],
    end: CUES.youDragB[1],
    to: etaThumbOnPlate,
    easing: (value: number) => value,
  },
  { start: CUES.runClick3 - 0.32, end: CUES.runClick3 - 0.02, to: runButtonOnPlate },
  // You let go and sit back, which also hands the run button back to her.
  { start: CUES.breakFlash + 1.3, end: CUES.breakFlash + 2.7, to: YOU_PARK },
];

const MS_SMITH_CLICKS = [
  CUES.expandClick,
  CUES.runClick1,
  CUES.runClick2,
  CUES.presetOpen,
  CUES.presetPick,
  CUES.runClick4,
];
const YOU_CLICKS = [CUES.runClick3];

const Pointer: React.FC<{
  at: Point;
  color: string;
  name: string;
  opacity: number;
  /** 0–1, the press that shrinks the arrow on a click. */
  press: number;
}> = ({ at, color, name, opacity, press }) => (
  <div
    style={{
      left: at.x,
      opacity,
      position: "absolute",
      top: at.y,
      zIndex: 40,
    }}
  >
    <svg
      width={26}
      height={30}
      viewBox="0 0 26 30"
      style={{
        display: "block",
        filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))",
        scale: 1 - press * 0.14,
        transformOrigin: "top left",
      }}
    >
      <path
        d="M 1 1 L 1 21.5 L 6.4 16.4 L 10.2 25.6 L 14.4 23.8 L 10.6 14.8 L 18 14.4 Z"
        fill={color}
        stroke="#ffffff"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </svg>
    <span
      style={{
        background: color,
        borderRadius: 4,
        color: "#ffffff",
        display: "inline-block",
        fontFamily: MONO,
        fontSize: 11,
        fontWeight: 600,
        left: 17,
        letterSpacing: "0.04em",
        lineHeight: "14px",
        padding: "3px 6px",
        position: "absolute",
        top: 13,
        whiteSpace: "nowrap",
      }}
    >
      {name}
    </span>
  </div>
);

const Ripple: React.FC<{ at: Point; color: string; strength: number }> = ({
  at,
  color,
  strength,
}) => {
  if (strength <= 0) return null;
  const radius = 8 + (1 - strength) * 52;
  return (
    <div
      style={{
        border: `2px solid ${color}`,
        borderRadius: "50%",
        height: radius * 2,
        left: at.x - radius,
        opacity: strength * 0.7,
        position: "absolute",
        top: at.y - radius,
        width: radius * 2,
        zIndex: 39,
      }}
    />
  );
};

export const CursorLayer: React.FC<{ t: number }> = ({ t }) => {
  const fade = 1 - ramp(t, CUES.cursorsOut, [0, 1], { easing: EASE_OUT });
  const msSmithIn = ramp(t, [CUES.msSmithCursorIn, CUES.msSmithCursorIn + 0.4]);
  const youIn = ramp(t, [CUES.youCursorIn, CUES.youCursorIn + 0.4]);
  if (msSmithIn <= 0) return null;

  const msSmithBase = cursorAt(MS_SMITH_PARK, msSmithMoves, t);
  const youBase = cursorAt(YOU_PARK, youMoves, t);
  const msSmithJitter = drift(t, 1.7);
  const youJitter = drift(t, 4.2);
  const msSmith = { x: msSmithBase.x + msSmithJitter.x, y: msSmithBase.y + msSmithJitter.y };
  const you = { x: youBase.x + youJitter.x, y: youBase.y + youJitter.y };

  const msSmithPress = MS_SMITH_CLICKS.reduce(
    (peak, at) => Math.max(peak, impulse(t, at - 0.02, 0.2)),
    0,
  );
  const youPress = YOU_CLICKS.reduce(
    (peak, at) => Math.max(peak, impulse(t, at - 0.02, 0.2)),
    0,
  );

  return (
    <div
      style={{
        height: PLATE.height,
        left: 0,
        pointerEvents: "none",
        position: "absolute",
        top: 0,
        width: PLATE.width,
      }}
    >
      {MS_SMITH_CLICKS.filter((at) => t >= at && t < at + 0.62).map((at) => (
        <Ripple
          key={at}
          at={msSmith}
          color={MS_SMITH_COLOR}
          strength={1 - ramp(t, [at, at + 0.62])}
        />
      ))}
      {YOU_CLICKS.filter((at) => t >= at && t < at + 0.62).map((at) => (
        <Ripple
          key={at}
          at={you}
          color={YOU_COLOR}
          strength={1 - ramp(t, [at, at + 0.62])}
        />
      ))}

      <Pointer
        at={msSmith}
        color={MS_SMITH_COLOR}
        name="Ms. Smith"
        opacity={msSmithIn * fade}
        press={msSmithPress}
      />
      {youIn > 0 ? (
        <Pointer
          at={you}
          color={YOU_COLOR}
          name="You"
          opacity={youIn * fade}
          press={youPress}
        />
      ) : null}
    </div>
  );
};
