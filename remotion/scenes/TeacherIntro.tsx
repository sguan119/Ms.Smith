import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useVideoConfig,
} from "remotion";

import { Orb } from "../Orb";
import type { TimedBeat } from "../types";

export const TeacherIntro: React.FC<{
  beat: TimedBeat;
  frame: number;
  level: number;
  bins: number[];
}> = ({ beat, frame, level, bins }) => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        gap: 64,
        padding: 160,
      }}
    >
      <Interactive.Div
        name="Orb stage"
        style={{
          alignItems: "center",
          display: "flex",
          justifyContent: "center",
          opacity: interpolate(frame, [0, 22], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
          scale: interpolate(frame, [0, 34], [0.86, 1], {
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
        name="Teacher caption"
        style={{
          color: "rgba(244, 242, 239, 0.92)",
          fontFamily: "IBM Plex Sans",
          fontSize: 60,
          fontWeight: 400,
          lineHeight: 1.34,
          maxWidth: 1240,
          textAlign: "center",
          opacity: interpolate(
            frame,
            [8, 28, durationInFrames - 12, durationInFrames],
            [0, 1, 1, 0],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            },
          ),
        }}
      >
        {beat.text}
      </Interactive.Div>
    </AbsoluteFill>
  );
};
