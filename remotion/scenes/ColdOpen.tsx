import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useVideoConfig,
} from "remotion";

import type { TimedBeat } from "../types";

export const ColdOpen: React.FC<{ beat: TimedBeat; frame: number }> = ({
  beat,
  frame,
}) => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        alignItems: "flex-start",
        justifyContent: "center",
        padding: 160,
      }}
    >
      <Interactive.Div
        name="Cold open line"
        style={{
          color: "#f4f2ef",
          fontFamily: "IBM Plex Serif",
          fontSize: 96,
          fontWeight: 400,
          letterSpacing: -1.5,
          lineHeight: 1.28,
          maxWidth: 1360,
          opacity: interpolate(
            frame,
            [0, 18, durationInFrames - 14, durationInFrames],
            [0, 1, 1, 0],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            },
          ),
          translate: interpolate(frame, [0, 26], ["0px 26px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        {beat.text}
      </Interactive.Div>
    </AbsoluteFill>
  );
};
