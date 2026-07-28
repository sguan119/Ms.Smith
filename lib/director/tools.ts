import { z } from "zod";

import { quadraticPatchSchema } from "@/lib/benches/quadratic-optimizer/schema";

export const quadraticDirectorPatchSchema = quadraticPatchSchema.omit({
  running: true,
});

const id = z.string().trim().min(1);
const directedEvidence = {
  misconceptionId: id.optional(),
  rationale: z.string().trim().min(1).optional(),
};

export const directorToolSchemas = {
  board_add: z.object({ elementId: id }).strict(),
  board_highlight: z.object({ elementId: id, part: id.optional() }).strict(),
  board_clear_highlight: z.object({}).strict(),
  bench_preset: z
    .object({ benchId: id, presetId: id, ...directedEvidence })
    .strict()
    .superRefine((value, context) => {
      if (Boolean(value.misconceptionId) !== Boolean(value.rationale)) {
        context.addIssue({
          code: "custom",
          message: "misconceptionId and rationale must be supplied together",
        });
      }
    }),
  bench_set_state: z
    .object({
      benchId: id,
      patch: quadraticDirectorPatchSchema,
      ...directedEvidence,
    })
    .strict()
    .superRefine((value, context) => {
      if (Boolean(value.misconceptionId) !== Boolean(value.rationale)) {
        context.addIssue({
          code: "custom",
          message: "misconceptionId and rationale must be supplied together",
        });
      }
    }),
  bench_read: z.object({ benchId: id }).strict(),
  expand: z.object({ elementId: id }).strict(),
  collapse: z.object({ elementId: id.optional() }).strict(),
  board_break: z.object({}).strict(),
  erase: z.object({ elementId: id }).strict(),
} as const;

export type DirectorToolName = keyof typeof directorToolSchemas;

export const DIRECTOR_TOOL_NAMES = Object.freeze(
  Object.keys(directorToolSchemas) as DirectorToolName[],
);

export const ACTOR_TOOL_NAMES = Object.freeze([
  "board_highlight",
  "board_clear_highlight",
  "bench_read",
  "expand",
  "collapse",
] as const);

const toolDescriptions: Record<DirectorToolName, string> = {
  board_add: "Append a lesson-pack element by reference id.",
  board_highlight: "Highlight an active-board element or stable internal part.",
  board_clear_highlight: "Clear the current highlight.",
  bench_preset: "Apply a lesson-pack preset; include directed evidence fields only for a diagnosed counterexample.",
  bench_set_state: "Apply a schema-bounded bench patch; include directed evidence fields only for a diagnosed counterexample.",
  bench_read: "Read a fresh merged declarative and transient bench snapshot.",
  expand: "Expand an eligible active-board element.",
  collapse: "Collapse the stage element.",
  board_break: "Start a new append-only board.",
  erase: "Withdraw only the active board's most recently appended element.",
};

function schemaForOpenAi(name: DirectorToolName): Record<string, unknown> {
  switch (name) {
    case "board_add":
    case "expand":
    case "erase":
      return {
        type: "object",
        properties: { elementId: { type: "string" } },
        required: ["elementId"],
        additionalProperties: false,
      };
    case "board_highlight":
      return {
        type: "object",
        properties: {
          elementId: { type: "string" },
          part: { type: "string" },
        },
        required: ["elementId"],
        additionalProperties: false,
      };
    case "bench_preset":
      return {
        type: "object",
        properties: {
          benchId: { type: "string" },
          presetId: { type: "string" },
          misconceptionId: { type: "string" },
          rationale: { type: "string" },
        },
        required: ["benchId", "presetId"],
        additionalProperties: false,
      };
    case "bench_set_state":
      return {
        type: "object",
        properties: {
          benchId: { type: "string" },
          patch: {
            type: "object",
            properties: {
              optimizer: {
                type: "string",
                enum: ["gd", "momentum", "precond"],
              },
              eta: { type: "number", minimum: 0.001, maximum: 1.2 },
              beta: { type: "number", minimum: 0, maximum: 0.99 },
              lambda: {
                type: "array",
                items: { type: "number", minimum: 0.5, maximum: 20 },
                minItems: 2,
                maxItems: 2,
              },
              rotation: { type: "number", minimum: 0, maximum: 90 },
              start: {
                type: "array",
                items: { type: "number" },
                minItems: 2,
                maxItems: 2,
              },
              showEigenbasis: { type: "boolean" },
              precondBasis: {
                type: "string",
                enum: ["eigen", "screen"],
              },
              precondDiag: {
                type: "array",
                items: { type: "number", exclusiveMinimum: 0 },
                minItems: 2,
                maxItems: 2,
              },
            },
            additionalProperties: false,
          },
          misconceptionId: { type: "string" },
          rationale: { type: "string" },
        },
        required: ["benchId", "patch"],
        additionalProperties: false,
      };
    case "bench_read":
      return {
        type: "object",
        properties: { benchId: { type: "string" } },
        required: ["benchId"],
        additionalProperties: false,
      };
    case "collapse":
      return {
        type: "object",
        properties: { elementId: { type: "string" } },
        additionalProperties: false,
      };
    case "board_clear_highlight":
    case "board_break":
      return { type: "object", properties: {}, additionalProperties: false };
  }
}

export const openAiDirectorTools = DIRECTOR_TOOL_NAMES.map((name) => ({
  type: "function" as const,
  name,
  description: toolDescriptions[name],
  parameters: schemaForOpenAi(name),
  strict: false,
}));

export function parseToolArguments(name: string, input: unknown) {
  const schema = directorToolSchemas[name as DirectorToolName];
  if (!schema) return { success: false as const, error: `unknown tool: ${name}` };
  const result = schema.safeParse(input);
  return result.success
    ? { success: true as const, data: result.data }
    : { success: false as const, error: result.error.message };
}
