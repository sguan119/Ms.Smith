import { CUES } from "./cues";
import { EASE_IN_OUT, EASE_OUT, ramp } from "./timing";

// Waking up, from the inside. Two lids close slowly and snap open, and the room
// stays out of focus until the second one lifts — which is the whole reason the
// film can open on a black frame and still be a first-person shot.

const FRAME = { width: 1920, height: 1080 };

/**
 * `closed` is 1 when the eye is shut. Each lid is an ellipse-edged black shape
 * so the closing edge curves the way a lid does, rather than reading as a bar.
 */
const Lid: React.FC<{ closed: number; bottom?: boolean }> = ({
  closed,
  bottom,
}) => {
  const height = FRAME.height * 0.54 * closed;
  if (height <= 0.5) return null;
  return (
    <div
      style={{
        background: "#000000",
        // An elliptical edge, so the lid curves the way a lid does.
        borderRadius: bottom
          ? "50% 50% 0 0 / 78% 78% 0 0"
          : "0 0 50% 50% / 0 0 78% 78%",
        height,
        left: -FRAME.width * 0.06,
        position: "absolute",
        [bottom ? "bottom" : "top"]: 0,
        width: FRAME.width * 1.12,
      }}
    />
  );
};

/** One blink: slow to close, quick to open. */
const blink = (t: number, [start, end]: readonly [number, number]) => {
  const middle = start + (end - start) * 0.62;
  if (t < start || t > end) return 0;
  return t < middle
    ? ramp(t, [start, middle], [0, 1], { easing: EASE_IN_OUT })
    : ramp(t, [middle, end], [1, 0], { easing: EASE_OUT });
};

export const EyelidWipe: React.FC<{ t: number }> = ({ t }) => {
  // Before the first blink the eye is simply shut.
  const shut = 1 - ramp(t, [CUES.blink1[0] - 0.35, CUES.blink1[0]], [0, 1]);
  const closed = Math.max(
    shut,
    blink(t, CUES.blink1),
    blink(t, CUES.blink2),
    // the last lid does not fully lift until she says "Morning."
    1 - ramp(t, CUES.focus, [0, 1], { easing: EASE_OUT }),
  );
  if (closed <= 0.002) return null;

  return (
    <div
      style={{
        height: FRAME.height,
        left: 0,
        position: "absolute",
        top: 0,
        width: FRAME.width,
        zIndex: 70,
      }}
    >
      <Lid closed={closed} />
      <Lid closed={closed} bottom />
      {/* lashes: the soft darkness that stays a moment after the lid lifts */}
      <div
        style={{
          background:
            "radial-gradient(120% 92% at 50% 50%, rgba(0,0,0,0) 38%, rgba(0,0,0,0.86) 100%)",
          height: FRAME.height,
          left: 0,
          opacity: Math.min(1, closed * 1.5),
          position: "absolute",
          top: 0,
          width: FRAME.width,
        }}
      />
    </div>
  );
};

/** How much the world is still swimming, in pixels of blur. Each blink lets a
 *  little more of the room resolve; it is fully sharp as "Morning." lands. */
export const focusBlurAt = (t: number) => {
  const first = ramp(t, CUES.blink1, [18, 11]);
  const second = ramp(t, CUES.blink2, [0, 5]);
  const settle = ramp(t, CUES.focus, [0, 6], { easing: EASE_OUT });
  return Math.max(0, first - second - settle);
};
