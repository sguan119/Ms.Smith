import { BoardCard } from "../stage/BoardCard";
import { benchSnapshotAt, presetLabelAt } from "./bench";
import { benchTransform } from "./bench-layout";
import { BenchPanel } from "./BenchPanel";
import { BOARD_ITEMS, itemLeft } from "./board-content";
import { ChalkDefs, ChalkStroke, ChalkWriting } from "./chalk";
import { ChalkOutro, type OutroFigure } from "./ChalkOutro";
import { CUES } from "./cues";
import {
  BOARD_BORDER,
  BOARD_BORDER_BOTTOM,
  BOARD_FRAME,
  BOARD_GREEN,
  BOARD_FRAME_WOOD,
  BOARD_HEIGHT,
  BOARD_SCALE,
  BOARD_WIDTH,
  CHALK,
  COLUMN_GAP,
  COLUMN_WIDTH,
} from "./theme";
import { EASE_IN_OUT, EASE_OUT, EASE_POP, hash01, ramp } from "./timing";

// The board is the one thing on screen for the whole film, so it owns its own
// history: a chalk sketch in the dream, the lesson-pack cards during the recap,
// the bench expanded over them for Act 4, then wiped clean for the narrator to
// write on. Geometry is the product's: an 864x600 deck in a wooden frame, two
// 423px columns with an 18px gutter and a rule down the middle.

const CARD_IN = 0.6; // seconds for one card to land

/** The dream board: what she was drawing before you fell asleep. */
const ChalkSketch: React.FC<{ draw: number; fade: number }> = ({
  draw,
  fade,
}) => {
  if (fade >= 1) return null;
  return (
    <svg
      width={BOARD_WIDTH}
      height={BOARD_HEIGHT}
      viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
      style={{ left: 0, opacity: 1 - fade, position: "absolute", top: 0 }}
    >
      <ChalkDefs id="sketch" scale={2.4} />
      <ChalkWriting
        id="sketch-title"
        lines={["learning rate"]}
        progress={ramp(draw, [0, 0.22])}
        x={56}
        y={78}
        fontSize={46}
        filterId="sketch"
        opacity={0.82}
      />
      <ChalkStroke
        d="M 56 104 L 330 104"
        progress={ramp(draw, [0.2, 0.3])}
        width={2}
        opacity={0.4}
        seed={1}
        filterId="sketch"
      />
      {/* an axis pair and a bowl, mid-explanation */}
      <ChalkStroke
        d="M 120 400 L 120 168 M 120 400 L 420 400"
        progress={ramp(draw, [0.28, 0.46])}
        width={2.4}
        seed={2}
        filterId="sketch"
      />
      <ChalkStroke
        d="M 138 196 C 200 402 340 402 402 190"
        progress={ramp(draw, [0.44, 0.66])}
        width={2.8}
        seed={3}
        filterId="sketch"
      />
      <ChalkStroke
        d="M 168 250 L 214 330 L 262 292 L 300 352 L 330 320"
        progress={ramp(draw, [0.62, 0.82])}
        width={2.2}
        opacity={0.7}
        seed={4}
        filterId="sketch"
      />
      <ChalkWriting
        id="sketch-formula"
        lines={["θ ← θ − η ∇L(θ)"]}
        progress={ramp(draw, [0.78, 1])}
        x={520}
        y={228}
        fontSize={40}
        filterId="sketch"
        opacity={0.78}
      />
      <ChalkStroke
        d="M 520 268 C 604 254 700 262 782 252"
        progress={ramp(draw, [0.9, 1])}
        width={1.8}
        opacity={0.34}
        seed={6}
        filterId="sketch"
      />
    </svg>
  );
};

/** The eraser's leading edge: a band of smeared chalk that follows the wipe. */
const Smear: React.FC<{ x: number; strength: number }> = ({ x, strength }) => {
  if (strength <= 0) return null;
  return (
    <div
      style={{
        background:
          "linear-gradient(to right, rgba(247,244,233,0) 0%, rgba(247,244,233,0.14) 40%, rgba(247,244,233,0.30) 78%, rgba(247,244,233,0.08) 100%)",
        height: BOARD_HEIGHT,
        left: x - 128,
        opacity: strength,
        position: "absolute",
        top: 0,
        width: 168,
      }}
    />
  );
};

/** Anything the eraser is allowed to take off the board lives inside this. */
const Erasable: React.FC<{ eraseX: number; children: React.ReactNode }> = ({
  eraseX,
  children,
}) => (
  <div
    style={{
      clipPath: eraseX > 0 ? `inset(0 0 0 ${eraseX}px)` : undefined,
      height: BOARD_HEIGHT,
      left: 0,
      position: "absolute",
      top: 0,
      width: BOARD_WIDTH,
    }}
  >
    {children}
  </div>
);

export const Board: React.FC<{ t: number; figure?: OutroFigure }> = ({
  t,
  figure,
}) => {
  const sketchDraw = ramp(t, CUES.chalkDraw, [0, 1], { easing: EASE_OUT });
  // The dream's chalk does not vanish when the app arrives — it dims and stays
  // under the cards as the board's own history, which is what keeps Act 2 from
  // being a cut. The eraser in Act 5 is what finally takes it off.
  const sketchFade = ramp(t, CUES.boardSwap, [0, 0.8]);

  const { expand, left: benchLeft, top: benchTop, zoom: benchZoom } =
    benchTransform(t);

  const snapshot = benchSnapshotAt(t);
  const highlight =
    ramp(t, CUES.highlight, [0, 1], { easing: EASE_OUT }) *
    (1 - ramp(t, [CUES.highlightEnd, CUES.highlightEnd + 0.5]));

  const erase = ramp(t, CUES.erase, [0, 1], { easing: EASE_IN_OUT });
  const eraseX = erase * BOARD_WIDTH;

  return (
    <div
      style={{
        height: BOARD_FRAME.height,
        left: BOARD_FRAME.left,
        position: "absolute",
        top: BOARD_FRAME.top,
        width: BOARD_FRAME.width,
      }}
    >
      <div
        style={{
          background:
            "radial-gradient(58% 42% at 22% 24%, rgb(255 255 255 / 5.5%), transparent 70%)," +
            "radial-gradient(48% 34% at 76% 70%, rgb(255 255 255 / 4.5%), transparent 72%)," +
            BOARD_GREEN,
          border: `${BOARD_BORDER}px solid ${BOARD_FRAME_WOOD}`,
          borderBottomWidth: BOARD_BORDER_BOTTOM,
          boxShadow:
            "inset 0 0 70px rgb(0 0 0 / 55%), inset 0 2px 0 rgb(0 0 0 / 40%), 0 26px 60px rgb(20 16 10 / 46%)",
          boxSizing: "content-box",
          height: BOARD_HEIGHT,
          position: "relative",
          scale: BOARD_SCALE,
          transformOrigin: "top left",
          width: BOARD_WIDTH,
        }}
      >
        {/* The rule between the two columns, same 431px as the product. It
            arrives with the rest of the app: the dream board has no columns. */}
        <div
          style={{
            background: "rgb(240 244 236 / 8%)",
            height: "100%",
            left: COLUMN_WIDTH + COLUMN_GAP / 2 - 1,
            opacity: ramp(t, CUES.chromeIn) * (1 - erase),
            position: "absolute",
            top: 0,
            width: 2,
          }}
        />

        <Erasable eraseX={eraseX}>
          <ChalkSketch draw={sketchDraw} fade={sketchFade} />
        </Erasable>

        {/* the lesson: cards, then the bench over them */}
        <Erasable eraseX={eraseX}>
          <div
            style={{
              filter: `saturate(${1 - expand * 0.75})`,
              opacity: 1 - expand * 0.42,
            }}
          >
            {BOARD_ITEMS.map((item, index) => {
              const landsAt = CUES.cardsFrom + index * CUES.cardStagger;
              const entry = ramp(t, [landsAt, landsAt + CARD_IN], [0, 1], {
                easing: EASE_POP,
              });
              if (entry <= 0) return null;

              if (item.bench) {
                return (
                  <div
                    key={item.id}
                    style={{
                      background:
                        expand > 0.02
                          ? "rgb(253 241 231 / 12%)"
                          : "rgb(255 255 255 / 2%)",
                      border:
                        expand > 0.02
                          ? "2px dashed #c25a1f"
                          : "1px dashed rgb(240 244 236 / 34%)",
                      borderRadius: 10,
                      boxSizing: "border-box",
                      height: item.height,
                      left: itemLeft(item),
                      opacity: entry,
                      position: "absolute",
                      top: item.top,
                      width: COLUMN_WIDTH,
                    }}
                  />
                );
              }

              return (
                <div
                  key={item.id}
                  style={{
                    height: item.height,
                    left: itemLeft(item),
                    opacity: entry,
                    position: "absolute",
                    scale: 0.965 + entry * 0.035,
                    top: item.top,
                    translate: `0px ${(1 - entry) * 16}px`,
                    width: COLUMN_WIDTH,
                  }}
                >
                  <BoardCard
                    card={item.card!}
                    frame={Math.max(0, (t - landsAt) * 30)}
                  />
                </div>
              );
            })}
          </div>

          {/* the bench itself, mounted in its slot and scaled up on expand */}
          {t >= CUES.cardsFrom + 4 * CUES.cardStagger ? (
            <div
              style={{
                left: benchLeft,
                position: "absolute",
                top: benchTop,
                transformOrigin: "top left",
                scale: benchZoom,
                opacity: ramp(
                  t,
                  [
                    CUES.cardsFrom + 4 * CUES.cardStagger + 0.15,
                    CUES.cardsFrom + 4 * CUES.cardStagger + 0.65,
                  ],
                ),
                zIndex: 3,
              }}
            >
              <BenchPanel
                snapshot={snapshot}
                presetLabel={presetLabelAt(t)}
                highlight={highlight}
                presetOpen={
                  ramp(t, [CUES.presetOpen, CUES.presetOpen + 0.22]) *
                  (1 - ramp(t, [CUES.presetPick + 0.1, CUES.presetPick + 0.3]))
                }
                pressed={{
                  run: [
                    CUES.runClick1,
                    CUES.runClick2,
                    CUES.runClick3,
                    CUES.runClick4,
                  ].some((at) => t >= at && t < at + 0.16)
                    ? 1
                    : 0,
                  preset: t >= CUES.presetOpen && t < CUES.presetOpen + 0.18 ? 1 : 0,
                  etaGrab: Math.max(
                    t >= CUES.etaDragMove[0] - 0.1 && t < CUES.etaDragMove[1] + 0.2 ? 1 : 0,
                    t >= CUES.youDragA[0] - 0.1 && t < CUES.youDragB[1] + 0.2 ? 1 : 0,
                  ),
                }}
              />
            </div>
          ) : null}
        </Erasable>

        <Smear x={eraseX} strength={erase > 0 && erase < 1 ? 1 : 0} />

        {/* dust the eraser throws off, trailing behind its edge */}
        {erase > 0 && erase < 1 ? (
          <svg
            width={BOARD_WIDTH}
            height={BOARD_HEIGHT}
            style={{ left: 0, position: "absolute", top: 0 }}
          >
            {Array.from({ length: 46 }, (_, index) => {
              const lane = hash01(index * 3.7);
              const phase = hash01(index + 11);
              // Each mote is born at the edge and falls away behind it.
              const age = (erase * 3.2 + phase) % 1;
              return (
                <circle
                  key={index}
                  cx={eraseX - age * (34 + lane * 70)}
                  cy={lane * BOARD_HEIGHT + age * 46}
                  r={0.8 + hash01(index + 23) * 1.7}
                  fill={CHALK}
                  opacity={(1 - age) * 0.34}
                />
              );
            })}
          </svg>
        ) : null}

        <ChalkOutro t={t} figure={figure} />
      </div>
    </div>
  );
};
