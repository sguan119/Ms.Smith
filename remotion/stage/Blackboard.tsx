import { Easing, Interactive, interpolate, useCurrentFrame } from "remotion";

import {
  BOARD_BORDER,
  BOARD_BORDER_BOTTOM,
  BOARD_HEIGHT,
  BOARD_LEFT,
  BOARD_SCALE,
  BOARD_TOP,
  BOARD_WIDTH,
  COLUMN_GAP,
  COLUMN_WIDTH,
} from "../theme";
import { BoardCard } from "./BoardCard";
import { INTRO_CARDS, placeCards } from "./cards";
import { BOARD_IN_FRAMES, CARD_IN_FRAMES, CARD_STAGGER, type Marks } from "./marks";

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const PLACED = placeCards(INTRO_CARDS);

export const Blackboard: React.FC<{ marks: Marks }> = ({ marks }) => {
  const frame = useCurrentFrame();

  const arrival = interpolate(
    frame,
    [marks.boardIn, marks.boardIn + BOARD_IN_FRAMES],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: EASE_OUT },
  );

  if (arrival === 0) {
    return null;
  }

  return (
    <Interactive.Div
      name="Blackboard"
      style={{
        left: BOARD_LEFT,
        opacity: arrival,
        position: "absolute",
        top: BOARD_TOP,
        translate: `0px ${(1 - arrival) * 26}px`,
      }}
    >
      <div
        style={{
          background:
            "radial-gradient(58% 42% at 22% 24%, rgb(255 255 255 / 5.5%), transparent 70%)," +
            "radial-gradient(48% 34% at 76% 70%, rgb(255 255 255 / 4.5%), transparent 72%)," +
            "#2b3832",
          border: `${BOARD_BORDER}px solid #7d5c37`,
          borderBottomWidth: BOARD_BORDER_BOTTOM,
          boxShadow:
            "inset 0 0 70px rgb(0 0 0 / 55%), inset 0 2px 0 rgb(0 0 0 / 40%), 0 26px 60px rgb(40 32 20 / 26%)",
          boxSizing: "content-box",
          height: BOARD_HEIGHT,
          position: "relative",
          scale: BOARD_SCALE,
          transformOrigin: "top left",
          width: BOARD_WIDTH,
        }}
      >
        {/* The rule between the two columns, same 431px as the product. */}
        <div
          style={{
            background: "rgb(240 244 236 / 8%)",
            height: "100%",
            left: COLUMN_WIDTH + COLUMN_GAP / 2 - 1,
            position: "absolute",
            top: 0,
            width: 2,
          }}
        />

        {PLACED.map((card, index) => {
          // Cards land one after another, in packing order: left column top to
          // bottom, then right.
          const landsAt = marks.cardsIn + index * CARD_STAGGER;
          const local = frame - landsAt;
          if (local < 0) {
            return null;
          }
          const entry = interpolate(local, [0, CARD_IN_FRAMES], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: EASE_OUT,
          });

          return (
            <div
              key={card.id}
              style={{
                height: card.height,
                left: card.column === "left" ? 0 : COLUMN_WIDTH + COLUMN_GAP,
                opacity: entry,
                position: "absolute",
                scale: 0.965 + entry * 0.035,
                top: card.top,
                translate: `0px ${(1 - entry) * 16}px`,
                width: COLUMN_WIDTH,
              }}
            >
              <BoardCard card={card} frame={local} />
            </div>
          );
        })}
      </div>
    </Interactive.Div>
  );
};
