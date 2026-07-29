export type SceneId = "cold-open" | "teacher-intro" | "title-card";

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
  durationInFrames: number;
};

export type IntroProps = {
  beats: Beat[];
  /** Filled in by calculateMetadata; the inline default is intentionally empty. */
  timeline: TimedBeat[];
};
