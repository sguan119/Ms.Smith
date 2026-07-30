import { CUES } from "./cues";
import { EASE_IN_OUT, EASE_OUT, ramp } from "./timing";

// Waking up, from the inside. The film opens on a black frame with Sam still
// snoring; the lids then part into two ellipses of out-of-focus room, blink
// twice, and widen past the edge of the frame. That is the whole reason Act 1
// can be a first-person shot that never has to show a face — and why the room
// behind it is allowed to be a blur until "Morning." lands.

const FRAME = { width: 1920, height: 1080 };

/**
 * The two apertures, in frame pixels, at the size they hold between the blinks.
 * They overlap by a few dozen pixels on purpose: the seam has to be open,
 * because the camera puts the chalk teacher's head almost exactly at the centre
 * of the frame, and a black bridge there would hide the one thing in the shot.
 */
const EYE = { y: 540, left: 690, right: 1230, rx: 290, ry: 132 } as const;

/** Wide enough that the two ellipses together clear all four corners. */
const OPEN = { rx: 1500, ry: 950 } as const;

const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

/** One blink, as "how far down the lid is": quick to close, a touch slower back. */
const blink = (t: number, [start, end]: readonly [number, number]) => {
  if (t < start || t > end) return 0;
  const middle = start + (end - start) * 0.42;
  return t < middle
    ? ramp(t, [start, middle], [0, 1], { easing: EASE_IN_OUT })
    : ramp(t, [middle, end], [1, 0], { easing: EASE_OUT });
};

/**
 * The black curtain the eyes are holes in. One SVG rect masked by two blurred
 * ellipses: `feather` is what keeps the edge reading as a lash line rather than
 * as a vector wipe. The filter region is pinned to the frame, because the
 * default bbox-relative one collapses with the ellipses during a blink and
 * would clip the blur exactly when it matters most.
 */
const Curtain: React.FC<{
  cy: number;
  feather: number;
  rx: number;
  ry: number;
}> = ({ cy, feather, rx, ry }) => (
  <svg
    height={FRAME.height}
    style={{ display: "block", left: 0, position: "absolute", top: 0 }}
    viewBox={`0 0 ${FRAME.width} ${FRAME.height}`}
    width={FRAME.width}
  >
    <defs>
      <filter
        filterUnits="userSpaceOnUse"
        height={FRAME.height}
        id="eyelid-feather"
        width={FRAME.width}
        x={0}
        y={0}
      >
        <feGaussianBlur stdDeviation={feather} />
      </filter>
      <mask
        height={FRAME.height}
        id="eyelid-aperture"
        maskUnits="userSpaceOnUse"
        width={FRAME.width}
        x={0}
        y={0}
      >
        <rect fill="#ffffff" height={FRAME.height} width={FRAME.width} />
        {/* the holes. An ellipse with ry 0 draws nothing, which is what makes a
            shut eye simply a black frame. */}
        <g filter="url(#eyelid-feather)">
          <ellipse cx={EYE.left} cy={cy} fill="#000000" rx={rx} ry={ry} />
          <ellipse cx={EYE.right} cy={cy} fill="#000000" rx={rx} ry={ry} />
        </g>
      </mask>
    </defs>
    <rect
      fill="#000000"
      height={FRAME.height}
      mask="url(#eyelid-aperture)"
      width={FRAME.width}
    />
  </svg>
);

export const EyelidWipe: React.FC<{ t: number }> = ({ t }) => {
  /** 0 while the eyes are still shut, 1 once the lids have parted. */
  const crack = ramp(t, CUES.eyesCrack, [0, 1], { easing: EASE_OUT });
  /** How far down a lid is, mid-blink. */
  const lid = Math.max(blink(t, CUES.blink1), blink(t, CUES.blink2));
  /**
   * 1 once the apertures have widened past the frame. Linear on purpose: what
   * the audience reads is the black *area* left outside two growing ellipses,
   * which runs away from the radii much faster than they grow. Easing this as
   * well made the eyes snap open in three frames, so the shape of the widening
   * lives in `grow` instead.
   */
  const open = ramp(t, CUES.eyesOpen, [0, 1], { easing: (x) => x });
  const grow = Math.pow(open, 1.8);
  /** 1 once the room is sharp; the lashes' shadow goes with it. */
  const settled = ramp(t, CUES.focus, [0, 1], { easing: EASE_OUT });

  if (open >= 1 && settled >= 1) return null;

  // Opening is mostly vertical — a slit that widens — so the aperture keeps a
  // little of its width in reserve until the eye is properly awake.
  const eyeRy = EYE.ry * crack * (1 - lid);
  const rx = lerp(EYE.rx * (0.78 + 0.22 * crack), OPEN.rx, grow);
  const ry = lerp(eyeRy, OPEN.ry, grow);
  // A lid comes down from above, so the lower lash line stays put: the aperture
  // loses its height off the top edge rather than shrinking about its centre.
  const cy = EYE.y + (EYE.ry - eyeRy) * 0.62 * (1 - grow);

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
      {open < 1 ? (
        <Curtain
          cy={cy}
          feather={lerp(16, 90, grow)}
          rx={rx}
          ry={Math.max(0, ry)}
        />
      ) : null}
      {/* lashes: the soft darkness that outlives the lids, and clears with the
          blur rather than with them */}
      <div
        style={{
          background:
            "radial-gradient(120% 92% at 50% 50%, rgba(0,0,0,0) 42%, rgba(0,0,0,0.86) 100%)",
          height: FRAME.height,
          left: 0,
          opacity: 0.62 * (1 - settled),
          position: "absolute",
          top: 0,
          width: FRAME.width,
        }}
      />
    </div>
  );
};

/** How much the world is still swimming, in pixels of blur. The lids parting
 *  lets a little of the room resolve; it is fully sharp as "Morning." lands. */
export const focusBlurAt = (t: number) => {
  const shut = ramp(t, CUES.eyesCrack, [22, 12]);
  const opening = ramp(t, CUES.eyesOpen, [0, 4]);
  const settle = ramp(t, CUES.focus, [0, 8], { easing: EASE_OUT });
  return Math.max(0, shut - opening - settle);
};
