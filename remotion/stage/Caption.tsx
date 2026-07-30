import { Easing, Interactive, interpolate, useCurrentFrame } from "remotion";

import { BOARD_LEFT, INK, SANS } from "../theme";
import type { TimedBeat } from "../types";

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

// Subtitles stand in for the voiceover, so they are the only thing carrying the
// line: they hold for exactly as long as the line would be spoken, then clear
// the frame before anything else moves.
export const Caption: React.FC<{ beat: TimedBeat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const spoken = beat.spokenInFrames;
  const fadeIn = Math.min(12, Math.max(1, Math.round(spoken * 0.3)));
  const fadeOut = Math.max(fadeIn + 1, spoken - 12);

  const opacity = interpolate(frame, [0, fadeIn, fadeOut, spoken], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE_OUT,
  });

  // Centre stage while the orb has the room; down beside it once the board does.
  const onStage = beat.scene === "board";

  return (
    <Interactive.Div
      name={`Caption ${beat.id}`}
      style={{
        color: INK,
        fontFamily: SANS,
        fontSize: onStage ? 44 : 58,
        fontWeight: 400,
        left: onStage ? BOARD_LEFT : 0,
        lineHeight: 1.4,
        opacity,
        position: "absolute",
        textAlign: onStage ? "left" : "center",
        top: onStage ? 900 : 764,
        translate: `0px ${interpolate(frame, [0, 24], [14, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: EASE_OUT,
        })}px`,
        width: onStage ? 1150 : 1920,
      }}
    >
      {beat.text}
    </Interactive.Div>
  );
};
