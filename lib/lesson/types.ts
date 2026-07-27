import { z } from "zod";

const idSchema = z.string().trim().min(1);
const textSchema = z.string().trim().min(1);

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.null(),
    z.boolean(),
    z.number(),
    z.string(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ]),
);

export const briefSchema = z
  .object({
    coreIdea: textSchema,
    notation: z.array(
      z
        .object({
          symbol: textSchema,
          means: textSchema,
          from: idSchema,
        })
        .strict(),
    ),
    benchGuide: textSchema,
    boundaries: textSchema,
  })
  .strict();

export const plannedActionSchema = z.discriminatedUnion("do", [
  z
    .object({
      do: z.literal("add"),
      id: idSchema,
    })
    .strict(),
  z
    .object({
      do: z.literal("preset"),
      benchId: idSchema,
      presetId: idSchema,
    })
    .strict(),
]);

export const beatSchema = z
  .object({
    id: idSchema,
    goal: textSchema,
    actions: z.array(plannedActionSchema),
    actorCue: textSchema,
    advance: textSchema,
    branches: z
      .array(
        z
          .object({
            on: textSchema,
            misconceptionId: idSchema.optional(),
            then: z.array(plannedActionSchema).optional(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict();

const formulaSchema = z
  .object({
    id: idSchema,
    latex: textSchema,
    label: textSchema,
    note: textSchema.optional(),
  })
  .strict();

const noteSchema = z
  .object({
    id: idSchema,
    role: z.enum(["keypoint", "takeaway"]),
    text: textSchema,
  })
  .strict();

const challengeSchema = z
  .object({
    id: idSchema,
    benchId: idSchema,
    task: textSchema,
    prediction: z
      .object({
        stem: textSchema,
        options: z
          .array(
            z
              .object({
                text: textSchema,
                misconceptionId: idSchema.nullable(),
              })
              .strict(),
          )
          .min(2),
      })
      .strict(),
    verdict: z
      .object({
        predicateId: idSchema,
        description: textSchema,
      })
      .strict(),
  })
  .strict();

export const assetLibrarySchema = z
  .object({
    formulas: z.array(formulaSchema),
    notes: z.array(noteSchema),
    challenges: z.array(challengeSchema),
  })
  .strict();

export const figureRefSchema = z
  .object({
    id: idSchema,
    component: idSchema,
    props: jsonValueSchema.optional(),
    caption: textSchema.optional(),
  })
  .strict();

export const benchRefSchema = z
  .object({
    id: idSchema,
    component: idSchema,
    initialState: jsonValueSchema,
    presets: z.array(
      z
        .object({
          id: idSchema,
          label: textSchema,
          patch: jsonValueSchema,
          purpose: textSchema,
        })
        .strict(),
    ),
  })
  .strict();

export const misconceptionSchema = z
  .object({
    id: idSchema,
    claim: textSchema,
    cues: z.array(textSchema),
    counter: z
      .object({
        benchId: idSchema,
        presetId: idSchema,
        whatToWatch: textSchema,
      })
      .strict(),
  })
  .strict();

export const lessonPackSchema = z
  .object({
    id: idSchema,
    meta: z
      .object({
        title: textSchema,
        source: textSchema,
        subject: textSchema,
      })
      .strict(),
    brief: briefSchema,
    plan: z.array(beatSchema).min(1),
    assets: assetLibrarySchema,
    figures: z.array(figureRefSchema),
    benches: z.array(benchRefSchema),
    misconceptions: z.array(misconceptionSchema),
  })
  .strict();

export type Brief = z.infer<typeof briefSchema>;
export type PlannedAction = z.infer<typeof plannedActionSchema>;
export type Beat = z.infer<typeof beatSchema>;
export type AssetLibrary = z.infer<typeof assetLibrarySchema>;
export type FigureRef = z.infer<typeof figureRefSchema>;
export type BenchRef = z.infer<typeof benchRefSchema>;
export type Misconception = z.infer<typeof misconceptionSchema>;
export type LessonPack = z.infer<typeof lessonPackSchema>;
