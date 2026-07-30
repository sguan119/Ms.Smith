import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, staticFile } from "remotion";

import { Backdrop } from "./Backdrop";
import { Blackboard } from "./stage/Blackboard";
import { Caption } from "./stage/Caption";
import { stageMarks } from "./stage/marks";
import { OrbLayer } from "./stage/OrbLayer";
import type { IntroProps } from "./types";

// One continuous room rather than cut scenes: the orb opens centre stage, the
// board fades up behind it, the orb takes the corner, and the lesson fills the
// board while it talks. Everything reads the absolute frame, so nothing resets
// at a beat boundary.
export const ConceptLabIntro: React.FC<IntroProps> = ({ timeline }) => {
  const marks = stageMarks(timeline);

  return (
    <AbsoluteFill style={{ backgroundColor: "#f2eee5" }}>
      <Backdrop />
      <Blackboard marks={marks} />
      <OrbLayer timeline={timeline} marks={marks} />

      {timeline.map((beat) => (
        <Sequence
          key={beat.id}
          name={beat.id}
          from={beat.from}
          durationInFrames={beat.durationInFrames}
        >
          {beat.audio ? <Audio src={staticFile(beat.audio)} /> : null}
          <Caption beat={beat} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
