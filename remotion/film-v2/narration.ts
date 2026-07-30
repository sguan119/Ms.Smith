import { z } from "zod";

import manifest from "../film-v2-narration.json";

// Single source of truth for the script and its timing: edit
// remotion/film-v2-narration.json, then run `npm run voiceover:film-v2` to
// voice it. That script writes each `audio` path and the *measured*
// `durationSeconds` back in, and mixes the 2:00 master against `startSeconds`.
// Nothing here should ever be a hand-pasted filename or a guessed length.

export const sceneSchema = z.enum([
  "wake",
  "reveal",
  "recap",
  "bench",
  "exit",
  "outro",
]);

export const speakerSchema = z.enum(["teacher", "student", "narrator", "none"]);

const beatSchema = z.object({
  id: z.string(),
  scene: sceneSchema,
  speaker: speakerSchema,
  startSeconds: z.number(),
  text: z.string(),
  direction: z.string(),
  /** Per-beat rate: the classroom runs at 1.12, the outro at its own tuned
   *  speeds. See docs/film-v2.md §3 before changing one. */
  speed: z.number().optional(),
  /** Path under public/, absent for the two picture-only beats. */
  audio: z.string().optional(),
  /** Measured by the voiceover script — never estimated here. */
  durationSeconds: z.number().optional(),
});

const manifestSchema = z.object({
  durationSeconds: z.number(),
  voices: z.record(speakerSchema.exclude(["none"]), z.string()),
  beats: z.array(beatSchema),
  finalAudio: z.string().optional(),
});

export type Scene = z.infer<typeof sceneSchema>;
export type Speaker = z.infer<typeof speakerSchema>;
export type Beat = z.infer<typeof beatSchema>;

export const NARRATION = manifestSchema.parse(manifest);
export const BEATS = NARRATION.beats;

/** Beats that actually carry a voice, in film order. */
export const VOICED_BEATS = BEATS.filter(
  (beat): beat is Beat & { audio: string; durationSeconds: number } =>
    Boolean(beat.audio) && beat.durationSeconds !== undefined,
);

const byId = new Map(BEATS.map((beat) => [beat.id, beat]));

export const beat = (id: string): Beat => {
  const found = byId.get(id);
  if (!found) {
    throw new Error(
      `film-v2: no beat "${id}" in film-v2-narration.json — staging is cued off beat ids`,
    );
  }
  return found;
};

/** When a line starts speaking. */
export const beatStart = (id: string) => beat(id).startSeconds;

/** When a line stops speaking (its start plus its measured length). */
export const beatEnd = (id: string) => {
  const found = beat(id);
  return found.startSeconds + (found.durationSeconds ?? 0);
};

/** The beat being spoken at time `t`, if any. Drives the orb and the memoji. */
export const speakingAt = (t: number) =>
  VOICED_BEATS.find(
    (candidate) =>
      t >= candidate.startSeconds &&
      t < candidate.startSeconds + candidate.durationSeconds,
  );
