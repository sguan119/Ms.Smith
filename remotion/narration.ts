import { z } from "zod";

import narration from "./narration.json";

// Single source of truth for the script: edit narration.json, then run
// `npm run narration` to voice it. That script writes each `audio` path back in,
// so no filename ever has to be pasted by hand.
const beatSchema = z.object({
  id: z.string(),
  scene: z.enum(["cold-open", "teacher-intro", "title-card"]),
  text: z.string(),
  audio: z.string().nullable(),
  fallbackSeconds: z.number(),
  holdAfterSeconds: z.number(),
});

export const BEATS = z.array(beatSchema).parse(narration.beats);
