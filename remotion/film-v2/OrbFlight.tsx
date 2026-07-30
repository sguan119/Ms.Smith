import { CUES } from "./cues";
import { SpeakingOrb } from "./Speech";
import { ORB_FORM, ORB_HOME } from "./theme";
import { EASE_OUT, impulse, ramp } from "./timing";

// The orb condenses centre stage out of the chalk dust, then takes the corner.
// It lives above the plate's chrome but inside the camera, so Act 5 pulls back
// from it along with everything else.

const FLIGHT_EASE = EASE_OUT;

export const OrbFlight: React.FC<{ t: number; fps: number }> = ({ t, fps }) => {
  const form = ramp(t, CUES.orbForm, [0, 1], { easing: EASE_OUT });
  if (form <= 0) return null;

  const travel = ramp(t, CUES.orbFlight, [0, 1], { easing: FLIGHT_EASE });
  const x = ORB_FORM.x + (ORB_HOME.x - ORB_FORM.x) * travel;
  // Arc the flight rather than sliding it flat.
  const y =
    ORB_FORM.y +
    (ORB_HOME.y - ORB_FORM.y) * travel -
    Math.sin(travel * Math.PI) * 58;
  const radius =
    (ORB_FORM.radius + (ORB_HOME.radius - ORB_FORM.radius) * travel) *
    (0.35 + form * 0.65);

  // Every tool call she makes pulses the orb in sympathy with the ripple.
  const pulse = [
    CUES.expandClick,
    CUES.terrainBadge,
    CUES.runClick1,
    CUES.etaDragMove[0],
    CUES.runClick2,
    CUES.highlightBadge,
    CUES.presetApply,
    CUES.runClick4,
  ].reduce((peak, at) => Math.max(peak, impulse(t, at, 0.5)), 0);

  return (
    <div
      style={{
        left: x,
        position: "absolute",
        top: y,
        transform: `translate(-50%, -50%) scale(${1 + pulse * 0.12})`,
      }}
    >
      <div
        style={{
          alignItems: "center",
          display: "flex",
          justifyContent: "center",
          opacity: form,
        }}
      >
        <SpeakingOrb t={t} fps={fps} radius={radius} />
      </div>
    </div>
  );
};
