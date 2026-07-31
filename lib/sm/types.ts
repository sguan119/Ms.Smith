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

export const executionRecordSchema = z
  .object({
    kind: z.enum([
      "tool",
      "prediction",
      "verdict",
      "director-input",
      "fallback",
      "demo",
      "opening",
    ]),
    name: z.string().min(1),
    source: z.enum(["director", "actor", "student", "stage-manager"]),
    status: z.enum(["applied", "rejected", "recorded"]),
    timestamp: z.number(),
    detail: z.string(),
  })
  .strict();

export const directorInputRecordSchema = z
  .object({
    timestamp: z.number(),
    currentBeatId: z.string().min(1),
    semanticSummary: z.array(z.string()),
    containsRawPointerEvents: z.boolean(),
  })
  .strict();

export const directorFallbackSchema = z
  .object({
    timestamp: z.number(),
    message: z.string().min(1),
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
    executionHistory: z.array(executionRecordSchema).default([]),
    directorInputs: z.array(directorInputRecordSchema).default([]),
    directorFallback: directorFallbackSchema.nullable().default(null),
    recipeSequence: z.number().int().positive(),
    channel: z.enum(["text", "voice", "fallback"]),
    demoShortcutActive: z.boolean().default(false),
    demoOpeningStarted: z.boolean().default(false),
    demoOpeningDelivered: z.boolean().default(false),
    lessonComplete: z.boolean().default(false),
    realtimeNetworkCalls: z.number().int().nonnegative().default(0),
  })
  .strict();

export type RecipeRecord = z.infer<typeof recipeRecordSchema>;
export type StageManagerSnapshot = z.infer<typeof stageManagerSnapshotSchema>;
export type StageManagerError = z.infer<typeof stageManagerErrorSchema>;
export type ExecutionRecord = z.infer<typeof executionRecordSchema>;
export type DirectorInputRecord = z.infer<typeof directorInputRecordSchema>;
