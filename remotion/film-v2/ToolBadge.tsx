import { CUES } from "./cues";
import { MS_SMITH_COLOR, MONO, ORB_HOME } from "./theme";
import { EASE_POP, ramp, window0to1 } from "./timing";

// Every time Ms. Smith changes the room, the actual tool call surfaces next to the
// orb for a beat. These are the real names from lib/director/tools.ts — the
// same calls the live director makes — which is what makes b18's "through
// semantic tools" checkable rather than a claim.

const CALLS = [
  { at: CUES.cardsFrom - 0.25, hold: 4.9, label: 'board_add ×7' },
  { at: CUES.expandClick, hold: 1.9, label: 'expand("bench")' },
  {
    at: CUES.terrainBadge,
    hold: 2.4,
    label: 'bench_set_state({ λ: [10, 0.5], rot: 28 })',
  },
  { at: CUES.etaDragMove[0] + 0.1, hold: 1.9, label: 'bench_set_state({ η: 0.165 })' },
  { at: CUES.highlightBadge, hold: 2.4, label: 'board_highlight("bench", "ball")' },
  {
    at: CUES.presetApply,
    hold: 2.6,
    label: 'bench_preset("momentum-rescue")',
  },
] as const;

export const ToolBadge: React.FC<{ t: number }> = ({ t }) => {
  const active = CALLS.find((call) => t >= call.at && t <= call.at + call.hold);
  if (!active) return null;
  const presence = window0to1(t, active.at, active.at + active.hold, 0.3);
  const pop = ramp(t, [active.at, active.at + 0.32], [0.9, 1], {
    easing: EASE_POP,
  });

  return (
    <div
      style={{
        left: ORB_HOME.x - 26,
        position: "absolute",
        textAlign: "right",
        top: ORB_HOME.y - 104,
        transform: "translateX(-100%)",
        zIndex: 45,
      }}
    >
      <span
        style={{
          background: "rgba(24, 20, 48, 0.9)",
          border: `1px solid ${MS_SMITH_COLOR}`,
          borderRadius: 6,
          color: "#ded9ff",
          display: "inline-block",
          fontFamily: MONO,
          fontSize: 13,
          letterSpacing: "0.02em",
          opacity: presence,
          padding: "5px 9px",
          scale: pop,
          transformOrigin: "right center",
          whiteSpace: "nowrap",
        }}
      >
        {active.label}
      </span>
    </div>
  );
};
