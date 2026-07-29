import {
  getWaveformPortion,
  useWindowedAudioData,
  visualizeAudio,
} from "@remotion/media-utils";

// How the orb answers the voice. These four numbers are the ones worth tuning
// once real narration is in — everything else in Orb.tsx is shape, not response.
const WINDOW_SECONDS = 0.32; // how far back the envelope remembers a peak
const RELEASE = 0.35; // peak decay across that window; lower falls off faster
const FULL_SCALE = 0.42; // waveform amplitude treated as "loud"
const CURVE = 0.75; // below 1 lifts quiet speech into visible motion

export type OrbLevel = {
  ready: boolean;
  /** 0–1 loudness envelope driving overall size. */
  level: number;
  /** Low-band spectrum, one value per blob lobe. */
  bins: number[];
};

export const useOrbLevel = ({
  src,
  frame,
  fps,
}: {
  src: string;
  frame: number;
  fps: number;
}): OrbLevel => {
  const { audioData, dataOffsetInSeconds } = useWindowedAudioData({
    src,
    frame,
    fps,
    windowInSeconds: 30,
  });

  if (!audioData) {
    return { ready: false, level: 0, bins: [] };
  }

  const bins = visualizeAudio({
    fps,
    frame,
    audioData,
    numberOfSamples: 32,
    optimizeFor: "speed",
    dataOffsetInSeconds,
  }).slice(0, 8);

  // Remotion renders every frame independently, so the attack/release envelope
  // is rebuilt from a trailing window each frame rather than carried in state.
  const now = frame / fps - dataOffsetInSeconds;
  const portion = getWaveformPortion({
    audioData,
    startTimeInSeconds: Math.max(0, now - WINDOW_SECONDS),
    durationInSeconds: WINDOW_SECONDS,
    numberOfSamples: 12,
  });

  let envelope = 0;
  for (const [index, sample] of portion.entries()) {
    const age = (portion.length - 1 - index) / Math.max(1, portion.length - 1);
    envelope = Math.max(envelope, sample.amplitude * Math.pow(RELEASE, age));
  }

  return {
    ready: true,
    level: Math.min(1, Math.pow(Math.min(1, envelope / FULL_SCALE), CURVE)),
    bins,
  };
};
