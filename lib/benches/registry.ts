import { QuadraticOptimizerBench } from "./quadratic-optimizer/QuadraticOptimizerBench";
import { quadraticPredicates } from "./quadratic-optimizer/predicates";
import {
  quadraticPatchSchema,
  quadraticStateSchema,
} from "./quadratic-optimizer/schema";
import type { BenchRegistration } from "./contract";

export const benchRegistry: Readonly<Record<string, BenchRegistration>> =
  Object.freeze({
    "loss-surface": {
      component: QuadraticOptimizerBench,
      stateSchema: quadraticStateSchema,
      patchSchema: quadraticPatchSchema,
      predicates: quadraticPredicates,
      expandable: true,
      source: "lib/benches/quadratic-optimizer/QuadraticOptimizerBench.tsx",
    },
  });
