import { CUES } from "./cues";
import { MemojiWindow } from "./Memoji";
import { VOICED_BEATS } from "./narration";
import { floorAt, scriptedLevel } from "./Speech";
import {
  CONVO_HEIGHT,
  CONVO_NAVY,
  CONVO_TAN,
  HEADER_HEIGHT,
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

// The product's chrome: thumbnail rail, header, transcript rail, conversation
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
 * The transcript rail: the conversation, as it happens. Bottom-anchored, both
 * because that is how a live transcript behaves and because the first-person
 * framing crops the top of the plate — anything anchored up there gets cut.
 */
const TRANSCRIPT = { top: 118, bottom: PLATE.height - CONVO_HEIGHT - 34 };

const TranscriptRail: React.FC<{ t: number }> = ({ t }) => {
  const said = VOICED_BEATS.filter((beat) => t >= beat.startSeconds);
  // Top-anchored while it fits — an empty rail with two lines pinned to the
  // floor looks broken — then scrolled up once it overflows. The height has to
  // be estimated rather than measured, because Remotion renders each frame
  // without a layout pass it can read back.
  const viewport = TRANSCRIPT.bottom - TRANSCRIPT.top - 10;
  const estimated = said.reduce(
    (total, beat) => total + 15 + Math.ceil(beat.text.length / 37) * 15 + 14,
    0,
  );
  const offset = Math.max(0, estimated - viewport);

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
      <span
        style={{
          color: "#6f6a63",
          fontFamily: MONO,
          fontSize: 10,
          left: 18,
          letterSpacing: "0.08em",
          position: "absolute",
          textTransform: "uppercase",
          top: TRANSCRIPT.top - 26,
        }}
      >
        transcript
      </span>
      <div
        style={{
          borderTop: "1px solid rgba(27, 25, 23, 0.1)",
          height: TRANSCRIPT.bottom - TRANSCRIPT.top,
          left: 18,
          overflow: "hidden",
          position: "absolute",
          top: TRANSCRIPT.top,
          width: RAIL_RIGHT - 36,
        }}
      >
        <div style={{ paddingTop: 10, translate: `0px ${-offset}px` }}>
          {said.map((beat) => {
            const fresh = ramp(t, [beat.startSeconds, beat.startSeconds + 0.35]);
            return (
              <div
                key={beat.id}
                style={{ marginBottom: 14, opacity: 0.5 + fresh * 0.5 }}
              >
                <span
                  style={{
                    color: beat.speaker === "teacher" ? CONVO_TAN : ORANGE,
                    display: "block",
                    fontFamily: MONO,
                    fontSize: 9,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                >
                  {beat.speaker === "teacher"
                    ? "ms. smith"
                    : beat.speaker === "student"
                      ? "you"
                      : "narration"}
                </span>
                <p
                  style={{
                    color: "#4a463f",
                    fontFamily: MONO,
                    fontSize: 11,
                    lineHeight: 1.36,
                    margin: "3px 0 0",
                  }}
                >
                  {beat.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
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

      {/* who has the floor; the subtitle lands directly under this */}
      <span
        style={{
          color: floor === "student" ? ORANGE : CONVO_TAN,
          fontFamily: MONO,
          fontSize: 10,
          fontWeight: 600,
          left: 168,
          letterSpacing: "0.08em",
          position: "absolute",
          textTransform: "uppercase",
          top: 26,
        }}
      >
        {floor === "student"
          ? "you · speaking"
          : floor === "teacher"
            ? "ms. smith · speaking"
            : "ms. smith · listening"}
      </span>

      {/* composer */}
      <div
        style={{
          alignItems: "center",
          background: "rgba(255, 255, 255, 0.07)",
          border: "1px solid rgba(242, 245, 248, 0.16)",
          borderRadius: 8,
          boxSizing: "border-box",
          color: "rgba(242, 245, 248, 0.42)",
          display: "flex",
          fontFamily: SANS,
          fontSize: 13,
          height: 32,
          left: 168,
          padding: "0 12px",
          position: "absolute",
          top: 112,
          width: 520,
        }}
      >
        ask Ms. Smith anything…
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
      <TranscriptRail t={t} />
      <ConversationStrip t={t} />
    </div>
  );
};
