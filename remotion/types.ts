export type SceneId = "greeting" | "podium" | "board";

export type Beat = {
  id: string;
  scene: SceneId;
  /** Spoken line, also shown as the caption. */
  text: string;
  /** Path under public/, or null until the voiceover for this line exists. */
  audio: string | null;
  /** Beat length used while `audio` is null. */
  fallbackSeconds: number;
  /** Silence held after the line before the next beat starts. */
  holdAfterSeconds: number;
};

export type TimedBeat = Beat & {
  from: number;
  /** Frames of speech only. The caption lives inside this window; the staging
   *  moves happen in the silence between it and `durationInFrames`. */
  spokenInFrames: number;
  durationInFrames: number;
};

export type IntroProps = {
  beats: Beat[];
  /** Filled in by calculateMetadata; the inline default is intentionally empty. */
  timeline: TimedBeat[];
};
