import type { ComponentType } from "react";
import type { z } from "zod";

import type {
  QuadraticDeclaredState,
  QuadraticPatch,
} from "./quadratic-optimizer/schema";

export type BenchEvent =
  | { type: "drag-eta"; eta: number; timestamp: number }
  | { type: "run"; timestamp: number }
  | { type: "step"; timestamp: number }
  | { type: "reset"; timestamp: number }
  | { type: "preset"; presetId: string; timestamp: number }
  | { type: "state"; state: unknown; timestamp: number };

export type Bench<State = unknown> = {
  getState(): State;
  setState(patch: unknown): void;
  subscribe(listener: (event: BenchEvent) => void): () => void;
  predicates: Readonly<Record<string, (state: unknown) => boolean>>;
};

export type BenchComponentProps = {
  initialState: QuadraticDeclaredState;
  presetId?: string;
  highlightedPart?: string;
  onEvent?: (event: BenchEvent) => void;
  onSemanticEvent?: (event: {
    type: string;
    message: string;
    data?: unknown;
  }) => void;
  onReady?: (bench: Bench) => void;
};

export type BenchRegistration = {
  component: ComponentType<BenchComponentProps>;
  stateSchema: z.ZodType;
  patchSchema: z.ZodType;
  predicates: Readonly<Record<string, (state: unknown) => boolean>>;
  expandable: boolean;
  source: string;
};

export type QuadraticBenchController = Bench<unknown> & {
  setState(patch: QuadraticPatch): void;
};
