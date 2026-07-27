import { z } from "zod";

import {
  conversationEntrySchema,
  predictionRecordSchema,
  semanticEventSchema,
} from "@/lib/director/types";
import { jsonValueSchema } from "@/lib/lesson/types";

export const recipeRecordSchema = z
  .object({
    misconceptionId: z.string().min(1),
    benchId: z.string().min(1),
    presetId: z.string().min(1).optional(),
    patch: jsonValueSchema.optional(),
    rationale: z.string().min(1),
    sequence: z.number().int().positive(),
    timestamp: z.number(),
  })
  .strict();

export const stageManagerErrorSchema = z
  .object({
    message: z.string(),
    timestamp: z.number(),
  })
  .strict();

export const stageManagerSnapshotSchema = z
  .object({
    currentBeatId: z.string().min(1),
    declaredBenches: z.record(z.string(), jsonValueSchema),
    predictions: z.array(predictionRecordSchema),
    recipes: z.array(recipeRecordSchema),
    conversation: z.array(conversationEntrySchema),
    semanticEvents: z.array(semanticEventSchema),
    errors: z.array(stageManagerErrorSchema),
    recipeSequence: z.number().int().positive(),
    channel: z.enum(["text", "voice", "fallback"]),
  })
  .strict();

export type RecipeRecord = z.infer<typeof recipeRecordSchema>;
export type StageManagerSnapshot = z.infer<typeof stageManagerSnapshotSchema>;
export type StageManagerError = z.infer<typeof stageManagerErrorSchema>;
