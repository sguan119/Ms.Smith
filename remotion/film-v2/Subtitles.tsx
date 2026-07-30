import { speakingAt } from "./narration";
import { ORANGE, SANS } from "./theme";
import { CONVO_TAN } from "./theme";
import { EASE_OUT, ramp } from "./timing";

// Dialogue lives in frame space, and for Acts 2–5 it lands inside the product's
// own conversation strip — directly under the "ms. smith · speaking" label the chrome
// draws — so the film's subtitles read as the app's captions rather than as
// something bolted on top. In Act 1 there is no app yet and in Act 6 the camera
// has left the room, so the line moves down to the bottom of the frame.

/** Frame y of the caption baseline, per act. */
const IN_STRIP = 926;
const IN_FRAME = 972;

export const Subtitles: React.FC<{ t: number }> = ({ t }) => {
  const active = speakingAt(t);
  if (!active) return null;

  const presence =
    ramp(t, [active.startSeconds, active.startSeconds + 0.22]) *
    (1 -
      ramp(t, [
        active.startSeconds + active.durationSeconds - 0.18,
        active.startSeconds + active.durationSeconds + 0.28,
      ]));

  // The caption sits inside the product's caption slot only while the camera is
  // inside the room. Act 1 has no app yet, and by the exit line the camera is
  // already pulling out, so the line leaves the UI and becomes film furniture.
  const narration = active.speaker === "narrator";
  const inStrip =
    !narration && active.scene !== "wake" && active.scene !== "exit";
  const top = inStrip ? IN_STRIP : IN_FRAME;

  return (
    <div
      style={{
        left: inStrip ? 300 : 0,
        opacity: presence,
        position: "absolute",
        textAlign: inStrip ? "left" : "center",
        top,
        translate: `0px ${ramp(t, [active.startSeconds, active.startSeconds + 0.4], [7, 0], { easing: EASE_OUT })}px`,
        // In-strip captions stop short of the orb's corner rather than running
        // under its glow.
        width: inStrip ? 980 : 1920,
        zIndex: 60,
      }}
    >
      {narration ? null : (
        <span
          style={{
            color: active.speaker === "student" ? ORANGE : CONVO_TAN,
            display: inStrip ? "none" : "block",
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
          textShadow: inStrip
            ? "0 1px 3px rgba(0,0,0,0.5)"
            : "0 2px 14px rgba(0,0,0,0.75)",
        }}
      >
        {active.text}
      </span>
    </div>
  );
};
