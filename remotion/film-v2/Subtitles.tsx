import { speakingAt } from "./narration";
import { ORANGE, SANS } from "./theme";
import { CONVO_TAN } from "./theme";
import { EASE_OUT, ramp } from "./timing";

// Dialogue lives in frame space, at the bottom of the frame — but only when the
// product is not already writing it down.
//
// The film used to draw its own caption into the conversation strip so it read
// as the app's. It no longer has to: the strip draws a real one now, in the
// place the product actually puts it (Chrome.tsx), so for every line that would
// have landed there this component stands down. Two captions in one strip is
// just the same sentence twice.
//
// What is left is the two stretches the product cannot caption: Act 1, where
// there is no app yet, and Act 6, where the camera has left the room and the
// voice is older Sam talking about it from outside.

/**
 * Distance from the bottom of the frame to the bottom of the caption block.
 *
 * Anchored to the bottom rather than to a fixed top, because the narrator's
 * lines are whole paragraphs and their height is not knowable here: outro-why
 * is 44 words and wraps to three lines, which top-anchored at y=972 ran off the
 * bottom of the frame with the last line cut in half. Growing upward, a long
 * line takes the room it needs and a short one still sits where it always did.
 */
const FROM_BOTTOM = 52;

export const Subtitles: React.FC<{ t: number }> = ({ t }) => {
  const active = speakingAt(t);
  if (!active) return null;

  // The room is captioning itself: anything spoken in it, once the app is up, is
  // already written in the conversation strip. Act 1 is before the app, and the
  // exit line plays over the pull-back with the strip shrinking out of legibility.
  const narration = active.speaker === "narrator";
  const captionedByTheApp =
    !narration && active.scene !== "wake" && active.scene !== "exit";
  if (captionedByTheApp) return null;

  const presence =
    ramp(t, [active.startSeconds, active.startSeconds + 0.22]) *
    (1 -
      ramp(t, [
        active.startSeconds + active.durationSeconds - 0.18,
        active.startSeconds + active.durationSeconds + 0.28,
      ]));

  return (
    <div
      style={{
        bottom: FROM_BOTTOM,
        left: 0,
        opacity: presence,
        position: "absolute",
        textAlign: "center",
        translate: `0px ${ramp(t, [active.startSeconds, active.startSeconds + 0.4], [7, 0], { easing: EASE_OUT })}px`,
        width: 1920,
        zIndex: 60,
      }}
    >
      {narration ? null : (
        <span
          style={{
            color: active.speaker === "student" ? ORANGE : CONVO_TAN,
            display: "block",
            fontFamily: SANS,
            fontSize: 19,
            fontWeight: 600,
            letterSpacing: "0.1em",
            marginBottom: 8,
            textTransform: "uppercase",
          }}
        >
          {active.speaker === "student" ? "you" : "ms. smith"}
        </span>
      )}
      <span
        style={{
          color: "#f4f1e8",
          display: "inline-block",
          fontFamily: SANS,
          fontSize: narration ? 38 : 32,
          fontWeight: 400,
          letterSpacing: "-0.005em",
          lineHeight: 1.34,
          maxWidth: narration ? 1420 : undefined,
          textShadow: "0 2px 14px rgba(0,0,0,0.75)",
        }}
      >
        {active.text}
      </span>
    </div>
  );
};
