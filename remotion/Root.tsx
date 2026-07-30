import { getAudioDurationInSeconds } from "@remotion/media-utils";
import { Composition, staticFile, type CalculateMetadataFunction } from "remotion";

import { ConceptLabIntro } from "./ConceptLabIntro";
import {
  ConceptLabFilmV2,
  FILM_DEFAULTS,
} from "./film-v2/ConceptLabFilmV2";
import { NARRATION } from "./film-v2/narration";
import { FPS } from "./film-v2/timing";
import { BEATS } from "./narration";
import type { IntroProps, TimedBeat } from "./types";

// Each beat is laid out back to back and the composition grows to fit. Beats
// whose voiceover has not been generated fall back to their placeholder length,
// so the Studio is previewable before any audio exists.
const calculateTimeline: CalculateMetadataFunction<IntroProps> = async ({
  props,
}) => {
  const timeline: TimedBeat[] = [];
  let cursor = 0;
  for (const beat of props.beats) {
    let spoken = beat.fallbackSeconds;
    if (beat.audio) {
      try {
        spoken = await getAudioDurationInSeconds(staticFile(beat.audio));
      } catch {
        spoken = beat.fallbackSeconds;
      }
    }
    const spokenInFrames = Math.max(1, Math.round(spoken * 30));
    const durationInFrames = Math.max(
      spokenInFrames,
      Math.round((spoken + beat.holdAfterSeconds) * 30),
    );
    timeline.push({ ...beat, from: cursor, spokenInFrames, durationInFrames });
    cursor += durationInFrames;
  }
  return {
    durationInFrames: Math.max(1, cursor),
    props: { ...props, timeline },
  };
};

export const RemotionRoot = () => {
  return (
    <>
      {/* The 2:00 demo film. Its length comes from the voiceover manifest, so
          re-recording the narration re-lengths the composition. */}
      <Composition
        id="ConceptLabFilmV2"
        component={ConceptLabFilmV2}
        durationInFrames={Math.round(NARRATION.durationSeconds * FPS)}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={FILM_DEFAULTS}
      />

      {/* The earlier 30s intro, kept for the title-card treatment. */}
      <Composition
        id="ConceptLabIntro"
        component={ConceptLabIntro}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        calculateMetadata={calculateTimeline}
        defaultProps={{ beats: BEATS, timeline: [] }}
      />
    </>
  );
};
