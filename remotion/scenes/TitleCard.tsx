import { AbsoluteFill, Easing, Interactive, interpolate } from "remotion";

import { Orb } from "../Orb";
import type { TimedBeat } from "../types";

export const TitleCard: React.FC<{
  beat: TimedBeat;
  frame: number;
  level: number;
  bins: number[];
}> = ({ frame, level, bins }) => {
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        gap: 48,
        padding: 160,
      }}
    >
      <Interactive.Div
        name="Title orb"
        style={{
          alignItems: "center",
          display: "flex",
          justifyContent: "center",
          scale: interpolate(frame, [0, 40], [1, 0.62], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 200 }),
            output: "perceptual-scale",
          }),
        }}
      >
        <Orb frame={frame} level={level} bins={bins} radius={155} />
      </Interactive.Div>

      <Interactive.Div
        name="Wordmark"
        style={{
          color: "#f4f2ef",
          fontFamily: "IBM Plex Serif",
          fontSize: 140,
          fontWeight: 600,
          letterSpacing: -3,
          lineHeight: 1.05,
          opacity: interpolate(frame, [12, 34], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
          translate: interpolate(frame, [12, 40], ["0px 18px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Concept Lab
      </Interactive.Div>

      <Interactive.Div
        name="Tagline"
        style={{
          color: "rgba(244, 242, 239, 0.62)",
          fontFamily: "IBM Plex Mono",
          fontSize: 44,
          fontWeight: 500,
          letterSpacing: 6,
          textTransform: "uppercase",
          opacity: interpolate(frame, [26, 48], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Prove me wrong
      </Interactive.Div>
    </AbsoluteFill>
  );
};
