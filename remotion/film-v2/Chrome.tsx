import { BOARD_ITEMS } from "./board-content";
import { CUES } from "./cues";
import { MemojiWindow } from "./Memoji";
import { VOICED_BEATS } from "./narration";
import { floorAt, scriptedLevel } from "./Speech";
import {
  BENCH_BLUE,
  CONVO_HEIGHT,
  CONVO_NAVY,
  HEADER_HEIGHT,
  INK,
  MEMOJI,
  MONO,
  MUTED,
  ORANGE,
  PAPER_DEEP,
  PLATE,
  RAIL_LEFT,
  RAIL_RIGHT,
  SANS,
} from "./theme";
import { EASE_OUT, EASE_POP, ramp } from "./timing";

// The product's chrome: thumbnail rail, header, verdict rail, conversation
// strip. It fades up around the board in Act 2 — the room does not cut to the
// app, the app grows out of the room.

const TITLE = "Why Training Circles Around in a Canyon";

const Header: React.FC = () => (
  <div
    style={{
      alignItems: "center",
      background: "rgba(255, 255, 255, 0.38)",
      borderBottom: "1px solid rgba(27, 25, 23, 0.1)",
      boxSizing: "border-box",
      display: "flex",
      height: HEADER_HEIGHT,
      justifyContent: "space-between",
      left: RAIL_LEFT,
      padding: "14px 28px 12px",
      position: "absolute",
      top: 0,
      width: PLATE.width - RAIL_LEFT - RAIL_RIGHT,
    }}
  >
    <div>
      <h1
        style={{
          fontFamily: SANS,
          fontSize: 17,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          lineHeight: 1.2,
          margin: 0,
        }}
      >
        {TITLE}
      </h1>
      <span
        style={{
          color: MUTED,
          display: "block",
          fontFamily: MONO,
          fontSize: 10,
          fontWeight: 500,
          letterSpacing: "0.06em",
          marginTop: 4,
          textTransform: "uppercase",
        }}
      >
        machine-learning · board 1
      </span>
    </div>
    <p
      style={{
        alignItems: "center",
        background: "#fdf1e7",
        border: "1px solid rgba(194, 90, 31, 0.28)",
        borderRadius: 999,
        color: "#a04a1a",
        display: "flex",
        fontFamily: MONO,
        fontSize: 11,
        fontWeight: 500,
        gap: 7,
        margin: 0,
        padding: "5px 11px",
      }}
    >
      <span
        style={{
          background: ORANGE,
          borderRadius: "50%",
          boxShadow: "0 0 0 3px rgba(194, 90, 31, 0.16)",
          height: 7,
          width: 7,
        }}
      />
      live
    </p>
  </div>
);

/** The thumbnail rail. One board so far, so one thumbnail and a ghost. */
const ThumbnailRail: React.FC = () => (
  <div
    style={{
      background: PAPER_DEEP,
      borderRight: "1px solid rgba(27, 25, 23, 0.12)",
      boxSizing: "border-box",
      height: PLATE.height,
      left: 0,
      position: "absolute",
      top: 0,
      width: RAIL_LEFT,
    }}
  >
    {/* Kept clear of the top crop: at the film's framing, plate y < 74 is
        off-frame, so the rail starts its content well below the header. */}
    {[0, 1].map((index) => (
      <div
        key={index}
        style={{
          background: index === 0 ? "#2b3832" : "rgba(43, 56, 50, 0.16)",
          border:
            index === 0
              ? "2px solid #7d5c37"
              : "1px dashed rgba(27, 25, 23, 0.22)",
          borderRadius: 2,
          boxSizing: "border-box",
          height: 52,
          left: 20,
          position: "absolute",
          top: 118 + index * 68,
          width: 72,
        }}
      />
    ))}
    <span
      style={{
        color: MUTED,
        fontFamily: MONO,
        fontSize: 9,
        left: 20,
        letterSpacing: "0.08em",
        position: "absolute",
        top: 96,
        textTransform: "uppercase",
      }}
    >
      boards
    </span>
  </div>
);

/**
 * The right rail. The conversation used to live here, which was wrong: in the
 * product the transcript is a caption inside the conversation strip, and this
 * rail is the verdict rail — what the class has claimed and what the bench has
 * since proven wrong. The film now matches, so this is evidence, not dialogue.
 *
 * It stays mostly empty through Act 1–3 because it honestly is: the counters are
 * the live ones, and they only start moving once she fills the board.
 */
const VerdictRail: React.FC<{ t: number }> = ({ t }) => {
  const onBoard = BOARD_ITEMS.filter(
    (_, index) => t >= CUES.cardsFrom + index * CUES.cardStagger,
  ).length;

  const counter = (label: string, value: string, index: number) => (
    <div
      key={label}
      style={{
        borderTop: "1px solid rgba(27, 25, 23, 0.09)",
        color: "#6f6a63",
        display: "flex",
        fontFamily: MONO,
        fontSize: 10,
        justifyContent: "space-between",
        left: 18,
        letterSpacing: "0.02em",
        padding: "7px 0",
        position: "absolute",
        top: PLATE.height - CONVO_HEIGHT - 92 + index * 25,
        width: RAIL_RIGHT - 36,
      }}
    >
      <span>{label}</span>
      <span style={{ color: "#4a463f", fontWeight: 600 }}>{value}</span>
    </div>
  );

  return (
    <div
      style={{
        background: PAPER_DEEP,
        borderLeft: "1px solid rgba(27, 25, 23, 0.12)",
        boxSizing: "border-box",
        height: PLATE.height,
        left: PLATE.width - RAIL_RIGHT,
        overflow: "hidden",
        position: "absolute",
        top: 0,
        width: RAIL_RIGHT,
      }}
    >
      {/* Kept below the top crop, like the thumbnail rail: at this framing
          anything above plate y ≈ 74 is off-frame. */}
      <div
        style={{
          alignItems: "flex-start",
          display: "flex",
          justifyContent: "space-between",
          left: 18,
          position: "absolute",
          top: 88,
          width: RAIL_RIGHT - 36,
        }}
      >
        <div>
          <span
            style={{
              color: "#6f6a63",
              display: "block",
              fontFamily: MONO,
              fontSize: 10,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            learning evidence
          </span>
          <strong
            style={{
              color: INK,
              display: "block",
              fontFamily: SANS,
              fontSize: 17,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              marginTop: 3,
            }}
          >
            Verdict rail
          </strong>
        </div>
        <span
          style={{
            border: "1px solid rgba(27, 25, 23, 0.18)",
            borderRadius: 7,
            color: "#4a463f",
            fontFamily: SANS,
            fontSize: 11,
            padding: "5px 9px",
          }}
        >
          Recipes
        </span>
      </div>

      {counter("elements on board", String(onBoard), 0)}
      {counter("student predictions", t >= CUES.run3 ? "1" : "0", 1)}
      {counter("snapshot", "saved", 2)}
    </div>
  );
};

/**
 * The conversation strip. It holds the orb, your self-view, the caption slot the
 * film's subtitles land in, and the composer.
 */
const ConversationStrip: React.FC<{ t: number }> = ({ t }) => {
  const floor = floorAt(t);
  const youLevel = scriptedLevel(t, "student");
  // Whoever is speaking, or whoever spoke last. Narration is skipped: in Act 6
  // that is older Sam talking about the product from outside it, and putting his
  // voice-over in the room's caption would make it something said in the room.
  const said = VOICED_BEATS.filter(
    (beat) => t >= beat.startSeconds && beat.speaker !== "narrator",
  ).at(-1);
  const memojiIn = ramp(t, [CUES.memojiIn, CUES.memojiIn + 0.5], [0, 1], {
    easing: EASE_POP,
  });
  const memojiOut = ramp(t, CUES.memojiOut, [0, 1], { easing: EASE_OUT });
  const left = RAIL_LEFT;
  const width = PLATE.width - RAIL_LEFT - RAIL_RIGHT;

  return (
    <div
      style={{
        background: CONVO_NAVY,
        boxSizing: "border-box",
        color: "#f2f5f8",
        height: CONVO_HEIGHT,
        left,
        position: "absolute",
        top: PLATE.height - CONVO_HEIGHT,
        width,
      }}
    >
      {/* your self-view */}
      <div
        style={{
          left: MEMOJI.x - left - 52,
          opacity: memojiIn * (1 - memojiOut),
          position: "absolute",
          scale: 0.86 + memojiIn * 0.14,
          top: MEMOJI.y - (PLATE.height - CONVO_HEIGHT) - 39,
        }}
      >
        <MemojiWindow width={104} height={78} level={youLevel} t={t} />
      </div>

      {/* The live caption — the product's transcript, in the product's place.
          This carries every word of Acts 2–5, so the film's own subtitle stands
          down while it is up (see Subtitles.tsx). It holds the last line after a
          speaker stops rather than clearing, because that is what a caption does
          and because a strip that empties between beats flickers. */}
      <div style={{ left: 168, position: "absolute", top: 26, width: 480 }}>
        <span
          style={{
            background: said?.speaker === "student" ? ORANGE : BENCH_BLUE,
            borderRadius: 999,
            color: "#ffffff",
            display: "inline-block",
            fontFamily: MONO,
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: "0.08em",
            padding: "3px 8px",
            textTransform: "uppercase",
          }}
        >
          {said?.speaker === "student" ? "you" : "ms.smith"}
        </span>
        <p
          style={{
            color: "#f2f5f8",
            fontFamily: SANS,
            // The product sets 19px. This is a shade larger because in the film
            // it is the only place the dialogue is written down — the subtitle
            // that used to carry it is off — and 19px at this scale is a label
            // rather than a caption.
            fontSize: 22,
            lineHeight: 1.34,
            margin: "7px 0 0",
            textShadow: "0 1px 3px rgba(0, 0, 0, 0.45)",
          }}
        >
          {said?.text ?? "Captions are always on."}
        </p>
      </div>

      {/* the voice controls, tucked left of the orb */}
      <div
        style={{
          alignItems: "center",
          display: "flex",
          gap: 3,
          height: 28,
          left: 672,
          position: "absolute",
          top: 30,
        }}
      >
        {[8, 17, 25, 13, 7].map((height, index) => (
          <i
            key={index}
            style={{
              background: ORANGE,
              borderRadius: 2,
              display: "block",
              height: floor === "student" ? height : height * 0.45,
              width: 3,
            }}
          />
        ))}
      </div>
      <div
        style={{
          border: "1px solid rgba(247, 244, 239, 0.34)",
          borderRadius: 8,
          boxSizing: "border-box",
          color: "rgba(247, 244, 239, 0.78)",
          fontFamily: MONO,
          fontSize: 10,
          left: 706,
          padding: "8px 10px",
          position: "absolute",
          top: 30,
          whiteSpace: "nowrap",
        }}
      >
        ⌨ type instead
      </div>
    </div>
  );
};

// The orb is deliberately *not* part of the chrome: it exists before the app
// does, so OrbFlight.tsx owns it and flies it into this strip in Act 2.
export const Chrome: React.FC<{ t: number }> = ({ t }) => {
  const arrival = ramp(t, CUES.chromeIn, [0, 1], { easing: EASE_OUT });
  if (arrival <= 0) return null;

  return (
    <div style={{ opacity: arrival }}>
      <ThumbnailRail />
      <Header />
      <VerdictRail t={t} />
      <ConversationStrip t={t} />
    </div>
  );
};
