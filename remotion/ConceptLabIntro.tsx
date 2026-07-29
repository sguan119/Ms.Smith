import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import { Backdrop } from "./Backdrop";
import { ColdOpen } from "./scenes/ColdOpen";
import { TeacherIntro } from "./scenes/TeacherIntro";
import { TitleCard } from "./scenes/TitleCard";
import type { IntroProps, TimedBeat } from "./types";
import { useOrbLevel } from "./useOrbLevel";

const BeatBody: React.FC<{
  beat: TimedBeat;
  frame: number;
  level: number;
  bins: number[];
}> = ({ beat, frame, level, bins }) => {
  if (beat.scene === "cold-open") {
    return <ColdOpen beat={beat} frame={frame} />;
  }
  if (beat.scene === "teacher-intro") {
    return (
      <TeacherIntro beat={beat} frame={frame} level={level} bins={bins} />
    );
  }
  return <TitleCard beat={beat} frame={frame} level={level} bins={bins} />;
};

// Split so the audio-data hook is never called for a beat without a voiceover.
const VoicedBeat: React.FC<{ beat: TimedBeat; src: string }> = ({
  beat,
  src,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { level, bins } = useOrbLevel({ src, frame, fps });
  return (
    <>
      <Audio src={src} />
      <BeatBody beat={beat} frame={frame} level={level} bins={bins} />
    </>
  );
};

const SilentBeat: React.FC<{ beat: TimedBeat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  return <BeatBody beat={beat} frame={frame} level={0} bins={[]} />;
};

export const ConceptLabIntro: React.FC<IntroProps> = ({ timeline }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#07070c" }}>
      <Backdrop />
      <AbsoluteFill>
        {timeline.map((beat) => (
          <Sequence
            key={beat.id}
            name={beat.id}
            from={beat.from}
            durationInFrames={beat.durationInFrames}
          >
            {beat.audio ? (
              <VoicedBeat beat={beat} src={staticFile(beat.audio)} />
            ) : (
              <SilentBeat beat={beat} />
            )}
          </Sequence>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
