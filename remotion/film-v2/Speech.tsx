import { staticFile, useVideoConfig } from "remotion";

import { Orb } from "../Orb";
import { useOrbLevel } from "../useOrbLevel";
import { speakingAt, type Speaker } from "./narration";

// The orb answers Ms. Smith's actual waveform — useOrbLevel is the product's own
// envelope follower — while the memoji's mouth runs a deterministic envelope,
// because at 90px across nobody can tell and it saves decoding a second clip.

const VoicedOrb: React.FC<{
  src: string;
  localFrame: number;
  frame: number;
  radius: number;
}> = ({ src, localFrame, frame, radius }) => {
  const { fps } = useVideoConfig();
  const { level, bins } = useOrbLevel({ src, frame: localFrame, fps });
  return <Orb frame={frame} level={level} bins={bins} radius={radius} />;
};

/** A breathing, idle orb: no voice, just presence. Enough lobe variation that
 *  it still reads as alive rather than as a sphere. */
const idleBins = (time: number) =>
  Array.from(
    { length: 8 },
    (_, index) =>
      0.42 +
      0.24 * Math.sin(time * 0.62 + index * 1.9) +
      0.12 * Math.sin(time * 0.31 + index * 3.1),
  );

export const SpeakingOrb: React.FC<{
  t: number;
  fps: number;
  radius: number;
  /** Dimmed while she is not the one in the room's focus. */
  opacity?: number;
}> = ({ t, fps, radius, opacity = 1 }) => {
  const frame = Math.round(t * fps);
  const active = speakingAt(t);
  // Only Ms. Smith moves the orb. The narrator is older Sam talking about the
  // product from outside it, so the orb idles under Act 6 rather than
  // lip-syncing a voice that is not its own.
  const hers = active?.speaker === "teacher";

  return (
    <div style={{ opacity }}>
      {hers && active ? (
        <VoicedOrb
          src={staticFile(active.audio)}
          localFrame={Math.round((t - active.startSeconds) * fps)}
          frame={frame}
          radius={radius}
        />
      ) : (
        <Orb frame={frame} level={0.12} bins={idleBins(t)} radius={radius} />
      )}
    </div>
  );
};

/**
 * A scripted speech envelope, gated to the window a given speaker is talking in.
 * Frame in, level out, identical on every render.
 */
export const scriptedLevel = (t: number, speaker: Speaker) => {
  const active = speakingAt(t);
  if (!active || active.speaker !== speaker) return 0;
  const local = t - active.startSeconds;
  const tail = active.durationSeconds - local;
  const gate = Math.min(1, local / 0.12, tail / 0.16);
  if (gate <= 0) return 0;
  const envelope =
    0.46 +
    0.3 * Math.sin(t * 7.9) +
    0.16 * Math.sin(t * 12.3 + 1.1) +
    0.08 * Math.sin(t * 19.7 + 2.4);
  return Math.max(0, Math.min(1, envelope)) * gate;
};

/** Who has the floor right now, for the UI's speaking indicators. */
export const floorAt = (t: number): Speaker | null =>
  speakingAt(t)?.speaker ?? null;
