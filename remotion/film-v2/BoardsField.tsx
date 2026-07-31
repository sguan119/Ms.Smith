import { CUES } from "./cues";
import { BOARD_FRAME_WOOD, BOARD_GREEN, PLATE, SERIF, MONO } from "./theme";
import { EASE_OUT, hash01, ramp } from "./timing";

// The last shot: the room you have been sitting in turns out to be one of
// thousands, lighting up in waves out of the dark. Laid out in plate space and
// centred on the plate, so as the camera pulls back the real classroom shrinks
// into the field rather than being replaced by it.
//
// The spread is sized against the camera's final zoom (0.085) so the field
// overflows a 1920x1080 frame — a field with visible edges is a texture, not a
// world — and each board is drawn at half its cell so darkness separates them.

const COLUMNS = 34;
const ROWS = 21;
const COUNT = COLUMNS * ROWS;
const SPREAD = { x: PLATE.width * 18, y: PLATE.height * 15 };
const CELL = { x: SPREAD.x / COLUMNS, y: SPREAD.y / ROWS };
const BOARD_WIDTH = CELL.x * 0.5;

const CELLS = Array.from({ length: COUNT }, (_, index) => {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  const x =
    PLATE.width / 2 -
    SPREAD.x / 2 +
    (column + 0.5) * CELL.x +
    (hash01(index * 1.7) - 0.5) * CELL.x * 0.5;
  const y =
    PLATE.height / 2 -
    SPREAD.y / 2 +
    (row + 0.5) * CELL.y +
    (hash01(index * 2.3 + 5) - 0.5) * CELL.y * 0.5;
  // Normalised to 1 at the far corner, so the wave timing and the falloff both
  // have a sane range to work with.
  const distance = Math.min(
    1,
    Math.hypot(
      (x - PLATE.width / 2) / (SPREAD.x / 2),
      (y - PLATE.height / 2) / (SPREAD.y / 2),
    ),
  );
  return {
    index,
    x,
    y,
    distance,
    scale: 0.78 + hash01(index * 3.1 + 9) * 0.44,
    /** Boards light up in rings spreading outward, with a little scatter. */
    delay: distance * 0.78 + hash01(index * 4.7) * 0.22,
  };
});

export const BoardsField: React.FC<{ t: number }> = ({ t }) => {
  const spread = ramp(t, CUES.fieldIn, [0, 1], { easing: EASE_OUT });
  if (spread <= 0) return null;

  return (
    <div
      style={{
        height: PLATE.height,
        left: 0,
        position: "absolute",
        top: 0,
        width: PLATE.width,
        zIndex: -1,
      }}
    >
      {CELLS.map((cell) => {
        // Leave the middle clear: the real classroom is standing there.
        if (cell.distance < 0.05) return null;
        const lit = ramp(spread, [cell.delay, cell.delay + 0.18]);
        if (lit <= 0) return null;
        const width = BOARD_WIDTH * cell.scale;
        const height = width * 0.66;
        // Boards nearer the camera's centre stay brighter; the field dissolves
        // into the dark at its edges instead of ending at a line.
        const depth = Math.pow(1 - cell.distance, 1.35);
        return (
          <div
            key={cell.index}
            style={{
              background: `radial-gradient(74% 62% at 38% 32%, rgba(255, 255, 255, ${(0.1 + depth * 0.12).toFixed(3)}), transparent 72%), ${BOARD_GREEN}`,
              border: `${Math.max(4, width * 0.016)}px solid ${BOARD_FRAME_WOOD}`,
              boxShadow: `0 0 ${width * 0.62}px rgba(132, 206, 172, ${(0.34 * lit * depth).toFixed(3)})`,
              boxSizing: "border-box",
              height,
              left: cell.x - width / 2,
              opacity: lit * (0.14 + depth * 0.8),
              position: "absolute",
              top: cell.y - height / 2,
              width,
            }}
          >
            {/* the faintest suggestion of chalk, so they read as taught-in */}
            <div
              style={{
                background: `linear-gradient(102deg, transparent 0 16%, rgba(247,244,233,${0.16 * depth}) 18% 30%, transparent 32% 58%, rgba(247,244,233,${0.1 * depth}) 60% 72%, transparent 74%)`,
                height: "100%",
                width: "100%",
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

/** The wordmark that lands over the field. */
export const Logo: React.FC<{ t: number }> = ({ t }) => {
  const presence = ramp(t, CUES.logoIn, [0, 1], { easing: EASE_OUT });
  if (presence <= 0) return null;
  return (
    <>
      {/* A pool of dark under the type: the field behind it is busy. It arrives
          with the field rather than with the type, because the wordmark now
          lands a clause earlier — while the room is still lit and there is
          nothing to darken but the classroom itself. */}
      <div
        style={{
          background:
            "radial-gradient(52% 32% at 50% 66%, rgba(5, 7, 10, 0.88) 0%, rgba(5, 7, 10, 0.66) 46%, rgba(5, 7, 10, 0) 100%)",
          inset: 0,
          opacity: presence * ramp(t, CUES.fieldIn, [0, 1], { easing: EASE_OUT }),
          position: "absolute",
          zIndex: 78,
        }}
      />
      {/* Sits below frame centre, leaving the one still-lit classroom visible
          above it: the board you were just sitting in front of. */}
      <div
        style={{
          left: 0,
          opacity: presence,
          position: "absolute",
          textAlign: "center",
          top: 620,
          width: 1920,
          zIndex: 80,
        }}
      >
        <div
          style={{
            color: "#f4f1e8",
            fontFamily: SERIF,
            fontSize: 100,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            translate: `0px ${(1 - presence) * 14}px`,
          }}
        >
          Ms. Smith
        </div>
        <div
          style={{
            color: "rgba(244, 241, 232, 0.66)",
            fontFamily: MONO,
            fontSize: 21,
            letterSpacing: "0.24em",
            marginTop: 24,
            opacity: ramp(t, [CUES.logoIn[0] + 0.55, CUES.logoIn[1]]),
            textTransform: "uppercase",
          }}
        >
          a teacher who stops for you
        </div>
      </div>
    </>
  );
};
