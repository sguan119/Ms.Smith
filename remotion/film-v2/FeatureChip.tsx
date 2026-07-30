import { CUES } from "./cues";
import { MONO } from "./theme";
import { EASE_OUT, ramp, window0to1 } from "./timing";

// The "how" of the film, and the only place it is stated: four silent caption
// bars over Act 4. There is no voiceover under the demo by design, so these
// carry what the product is doing while Ms. Smith and Sam only ever talk about the
// maths.

const CHIPS = [
  {
    id: "tools",
    window: CUES.chip1,
    text: "The AI teacher drives the board through semantic tools — expand · preset · run",
  },
  {
    id: "shared",
    window: CUES.chip2,
    text: "One live board, shared by teacher and student",
  },
  {
    id: "bench",
    window: CUES.chip3,
    text: "A real, hands-on bench — every run is simulated live",
  },
  {
    id: "reads",
    window: CUES.chip4,
    text: "She reads your bench state — and answers what YOU did",
  },
] as const;

/** Frame space, not plate space: this is film furniture, not product UI. */
export const FeatureChip: React.FC<{ t: number }> = ({ t }) => {
  const active = CHIPS.find(
    (chip) => t >= chip.window[0] && t <= chip.window[1],
  );
  if (!active) return null;
  const presence = window0to1(t, active.window[0], active.window[1], 0.55);
  const rise = ramp(t, [active.window[0], active.window[0] + 0.55], [12, 0], {
    easing: EASE_OUT,
  });

  return (
    <div
      style={{
        left: 0,
        position: "absolute",
        textAlign: "center",
        // Tucked against the top edge: at this framing the plate fills the
        // frame, and this is the only band the expanded bench never reaches.
        top: 12,
        width: 1920,
      }}
    >
      <span
        style={{
          background: "rgba(16, 22, 20, 0.74)",
          border: "1px solid rgba(247, 244, 233, 0.16)",
          borderRadius: 999,
          color: "rgba(247, 244, 233, 0.94)",
          display: "inline-block",
          fontFamily: MONO,
          fontSize: 22,
          fontWeight: 500,
          letterSpacing: "0.03em",
          opacity: presence,
          padding: "11px 26px",
          translate: `0px ${rise}px`,
        }}
      >
        {active.text}
      </span>
    </div>
  );
};
