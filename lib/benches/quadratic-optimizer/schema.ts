import { z } from "zod";

import { QUADRATIC_CONSTANTS } from "@/lib/sim/quadratic";

const pairSchema = z.tuple([z.number().finite(), z.number().finite()]);
const declaredShape = {
  optimizer: z.enum(["gd", "momentum", "precond"]),
  eta: z
    .number()
    .min(QUADRATIC_CONSTANTS.etaMin)
    .max(QUADRATIC_CONSTANTS.etaMax),
  beta: z
    .number()
    .min(QUADRATIC_CONSTANTS.betaMin)
    .max(QUADRATIC_CONSTANTS.betaMax),
  lambda: z.tuple([
    z
      .number()
      .min(QUADRATIC_CONSTANTS.lambdaMin)
      .max(QUADRATIC_CONSTANTS.lambdaMax),
    z
      .number()
      .min(QUADRATIC_CONSTANTS.lambdaMin)
      .max(QUADRATIC_CONSTANTS.lambdaMax),
  ]),
  rotation: z
    .number()
    .min(QUADRATIC_CONSTANTS.rotationMin)
    .max(QUADRATIC_CONSTANTS.rotationMax),
  start: pairSchema,
  showEigenbasis: z.boolean(),
  running: z.boolean(),
  precondBasis: z.enum(["eigen", "screen"]).optional(),
  precondDiag: z
    .tuple([z.number().positive(), z.number().positive()])
    .optional(),
} as const;

export const quadraticDeclaredStateSchema = z.object(declaredShape).strict();
export const quadraticPatchSchema = z.object(declaredShape).partial().strict();

export const quadraticStateSchema = z
  .object({
    ...declaredShape,
    ball: pairSchema.optional(),
    velocity: pairSchema.optional(),
    trajectory: z.array(pairSchema).optional(),
    lossHistory: z.array(z.number().nonnegative()).optional(),
    eigenHistory: z.array(pairSchema).optional(),
    updateDirections: z.array(pairSchema).optional(),
    initialLoss: z.number().nonnegative().optional(),
    step: z.number().int().nonnegative().optional(),
    pathLength: z.number().nonnegative().optional(),
    maxOvershoot: z.number().nonnegative().optional(),
    everDiverged: z.boolean().optional(),
  })
  .strict();

export type QuadraticDeclaredState = z.infer<
  typeof quadraticDeclaredStateSchema
>;
export type QuadraticPatch = z.infer<typeof quadraticPatchSchema>;
export type QuadraticState = z.infer<typeof quadraticStateSchema>;

export function initializeQuadraticState(
  input: QuadraticDeclaredState,
): Required<QuadraticState> {
  return {
    ...input,
    precondBasis: input.precondBasis ?? "screen",
    precondDiag: input.precondDiag ?? [1, 1],
    ball: input.start,
    velocity: [0, 0],
    trajectory: [input.start],
    lossHistory: [],
    eigenHistory: [],
    updateDirections: [],
    initialLoss: 0,
    step: 0,
    pathLength: 0,
    maxOvershoot: 0,
    everDiverged: false,
  };
}
