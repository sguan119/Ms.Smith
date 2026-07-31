import { z } from "zod";

import { jsonValueSchema } from "@/lib/lesson/types";

export const directorResponseLanguageSchema = z.enum([
  "en",
  "zh",
  "es",
  "fr",
  "de",
  "ja",
  "ko",
  "pt",
]);

export const conversationEntrySchema = z
  .object({
    role: z.enum(["student", "actor", "director", "system"]),
    text: z.string(),
    timestamp: z.number(),
  })
  .strict();

export const predictionRecordSchema = z
  .object({
    source: z.enum(["challenge", "assertion"]),
    text: z.string().min(1),
    timestamp: z.number(),
    challengeId: z.string().optional(),
    optionIndex: z.number().int().nonnegative().optional(),
    misconceptionId: z.string().nullable().optional(),
  })
  .strict();

export const semanticEventSchema = z
  .object({
    type: z.string().min(1),
    message: z.string().min(1),
    timestamp: z.number(),
    data: jsonValueSchema.optional(),
  })
  .strict();

export const directorContextSchema = z
  .object({
    lessonId: z.string().min(1),
    currentBeatId: z.string().min(1),
    board: jsonValueSchema,
    benches: z.record(z.string(), jsonValueSchema),
    responseLanguage: directorResponseLanguageSchema.default("en"),
    semanticEvents: z.array(semanticEventSchema),
    conversationTail: z.array(conversationEntrySchema),
    predictions: z.array(predictionRecordSchema),
  })
  .strict();

export const directorToolCallSchema = z
  .object({
    callId: z.string().min(1),
    name: z.string().min(1),
    arguments: z.unknown(),
  })
  .strict();

export const directorResponseSchema = z
  .object({
    beatId: z.string().min(1),
    toolCalls: z.array(directorToolCallSchema).default([]),
    conclusions: z.array(z.string()).default([]),
    diagnosis: z.string().optional(),
    confirmedPrediction: z.string().optional(),
  })
  .strict();

export const toolResultSchema = z
  .object({
    callId: z.string().min(1),
    output: jsonValueSchema,
  })
  .strict();

export const directorRoundRequestSchema = z
  .object({
    context: directorContextSchema,
    currentStudentInput: z.string().min(1).optional(),
    priorResponses: z.array(directorResponseSchema).max(4).default([]),
    toolResults: z.array(toolResultSchema).max(8).default([]),
  })
  .strict();

export type ConversationEntry = z.infer<typeof conversationEntrySchema>;
export type DirectorResponseLanguage = z.infer<
  typeof directorResponseLanguageSchema
>;
export type PredictionRecord = z.infer<typeof predictionRecordSchema>;
export type SemanticEvent = z.infer<typeof semanticEventSchema>;
export type DirectorContext = z.infer<typeof directorContextSchema>;
export type DirectorToolCall = z.infer<typeof directorToolCallSchema>;
export type DirectorResponse = z.infer<typeof directorResponseSchema>;
export type DirectorRoundRequest = z.infer<typeof directorRoundRequestSchema>;
export type ToolResult = z.infer<typeof toolResultSchema>;
