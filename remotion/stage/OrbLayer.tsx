import {
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import { Orb } from "../Orb";
import { ORB_CENTER, ORB_CORNER } from "../theme";
import type { TimedBeat } from "../types";
import { useOrbLevel } from "../useOrbLevel";
import { FLIGHT_FRAMES, type Marks } from "./marks";

/**
 * Placeholder mouth. Until the voiceover exists there is no waveform to answer,
 * so the orb runs a deterministic wobble — frame in, level out, same every
 * render — gated to the frames a caption is actually on screen.
 */
const scriptedVoice = (frame: number, gate: number) => {
  const t = frame / 30;
  const envelope =
    0.44 +
    0.3 * Math.sin(t * 7.3) +
    0.17 * Math.sin(t * 11.7 + 1.3) +
    0.09 * Math.sin(t * 19.1 + 2.7);
  return {
    level: Math.max(0, Math.min(1, envelope)) * gate,
    bins: Array.from(
      { length: 8 },
      (_, i) => 0.45 + 0.35 * Math.sin(t * (5.2 + i * 1.7) + i),
    ),
  };
};

const VoicedOrb: React.FC<{
  src: string;
  beatFrame: number;
  frame: number;
  radius: number;
}> = ({ src, beatFrame, frame, radius }) => {
  const { fps } = useVideoConfig();
  const { level, bins } = useOrbLevel({ src, frame: beatFrame, fps });
  return <Orb frame={frame} level={level} bins={bins} radius={radius} />;
};

export const OrbLayer: React.FC<{ timeline: TimedBeat[]; marks: Marks }> = ({
  timeline,
  marks,
}) => {
  const frame = useCurrentFrame();

  const travel = interpolate(
    frame,
    [marks.flight, marks.flight + FLIGHT_FRAMES],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.5, 0, 0.16, 1),
    },
  );

  const x = interpolate(travel, [0, 1], [ORB_CENTER.x, ORB_CORNER.x]);
  // Arc the flight instead of sliding it flat: rise a little, then settle.
  const y =
    interpolate(travel, [0, 1], [ORB_CENTER.y, ORB_CORNER.y]) -
    Math.sin(travel * Math.PI) * 64;
  const radius = interpolate(
    travel,
    [0, 1],
    [ORB_CENTER.radius, ORB_CORNER.radius],
  );

  const speaking = timeline.find(
    (beat) => frame >= beat.from && frame < beat.from + beat.spokenInFrames,
  );
  const gate = speaking
    ? interpolate(
        frame,
        [
          speaking.from,
          speaking.from + 6,
          speaking.from + speaking.spokenInFrames - 8,
          speaking.from + speaking.spokenInFrames,
        ],
        [0, 1, 1, 0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
      )
    : 0;

  const scripted = scriptedVoice(frame, gate);

  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        justifyContent: "center",
        left: x,
        position: "absolute",
        top: y,
        transform: "translate(-50%, -50%)",
      }}
    >
      {speaking?.audio ? (
        <VoicedOrb
          src={staticFile(speaking.audio)}
          beatFrame={frame - speaking.from}
          frame={frame}
          radius={radius}
        />
      ) : (
        <Orb
          frame={frame}
          level={scripted.level}
          bins={scripted.bins}
          radius={radius}
        />
      )}
    </div>
  );
};
