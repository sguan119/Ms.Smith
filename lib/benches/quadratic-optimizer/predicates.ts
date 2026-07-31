import {
  criticalEta,
  isOptimizerStable,
  norm,
  toEigenbasis,
} from "@/lib/sim/quadratic";

import {
  quadraticStateSchema,
  type QuadraticState,
} from "./schema";

// The execution plan names Appendix A.3, but that appendix is not present in
// the frozen repository. These values are the direct numerical interpretation
// of lesson-pack §6.5: 40 steps, <1% initial loss, >=90% critical eta, and
// repeated/near-constant behavior. Keeping them here makes that assumption
// explicit and testable.
export const PREDICATE_CONSTANTS = Object.freeze({
  stepBudget: 40,
  convergedLossRatio: 0.01,
  nearCriticalRatio: 0.9,
  etaDisplayTolerance: 0.0005,
  divergenceWindow: 4,
  divergenceGrowthRatio: 1.02,
  oscillationWindow: 6,
  oscillationAmplitudeTolerance: 0.12,
  oscillationMinAmplitude: 0.05,
  zigzagMinReversals: 4,
  reversalCosine: -0.2,
});

function parsed(input: unknown): QuadraticState | null {
  const result = quadraticStateSchema.safeParse(input);
  return result.success ? result.data : null;
}

function initialLoss(state: QuadraticState): number | null {
  const value = state.initialLoss ?? state.lossHistory?.[0];
  return value && value > 0 ? value : null;
}

export function convergedWithin(input: unknown): boolean {
  const state = parsed(input);
  if (!state || (state.step ?? 0) > PREDICATE_CONSTANTS.stepBudget) return false;
  if (state.everDiverged) return false;
  const baseline = initialLoss(state);
  const current = state.lossHistory?.at(-1);
  return (
    baseline !== null &&
    current !== undefined &&
    current < baseline * PREDICATE_CONSTANTS.convergedLossRatio
  );
}

export function convergedNearCritical(input: unknown): boolean {
  const state = parsed(input);
  return Boolean(
    state &&
      convergedWithin(state) &&
      state.eta + PREDICATE_CONSTANTS.etaDisplayTolerance >=
        PREDICATE_CONSTANTS.nearCriticalRatio * criticalEta(state.lambda),
  );
}

export function diverged(input: unknown): boolean {
  const state = parsed(input);
  if (!state) return false;
  if (state.everDiverged) return true;
  const history = state.trajectory ?? [];
  const window = history.slice(-PREDICATE_CONSTANTS.divergenceWindow);
  if (window.length < PREDICATE_CONSTANTS.divergenceWindow) return false;
  const distances = window.map(norm);
  const growing = distances
    .slice(1)
    .every(
      (distance, index) =>
        distance >
        distances[index] * PREDICATE_CONSTANTS.divergenceGrowthRatio,
    );
  return !isOptimizerStable(state) && growing;
}

export function oscillating(input: unknown): boolean {
  const state = parsed(input);
  if (!state || diverged(state)) return false;
  const history =
    state.eigenHistory ??
    state.trajectory?.map((point) => toEigenbasis(point, state));
  const values = history
    ?.slice(-PREDICATE_CONSTANTS.oscillationWindow)
    .map((point) => point[0]);
  if (!values || values.length < PREDICATE_CONSTANTS.oscillationWindow) {
    return false;
  }
  const alternating = values
    .slice(1)
    .every((value, index) => value * values[index] < 0);
  const amplitudes = values.map(Math.abs);
  const average =
    amplitudes.reduce((total, value) => total + value, 0) / amplitudes.length;
  const nearConstant =
    average >= PREDICATE_CONSTANTS.oscillationMinAmplitude &&
    amplitudes.every(
      (value) =>
        Math.abs(value - average) / average <=
        PREDICATE_CONSTANTS.oscillationAmplitudeTolerance,
    );
  return alternating && nearConstant;
}

export function reversalCount(updates: readonly (readonly [number, number])[]) {
  let reversals = 0;
  for (let index = 1; index < updates.length; index += 1) {
    const previous = updates[index - 1];
    const current = updates[index];
    const denominator = norm(previous) * norm(current);
    if (denominator === 0) continue;
    const cosine =
      (previous[0] * current[0] + previous[1] * current[1]) / denominator;
    if (cosine <= PREDICATE_CONSTANTS.reversalCosine) reversals += 1;
  }
  return reversals;
}

export function zigzag(input: unknown): boolean {
  const state = parsed(input);
  return Boolean(
    state &&
      reversalCount(state.updateDirections ?? []) >=
        PREDICATE_CONSTANTS.zigzagMinReversals,
  );
}

export const quadraticPredicates = Object.freeze({
  "converged-within": convergedWithin,
  "converged-near-critical": convergedNearCritical,
  diverged,
  oscillating,
  zigzag,
});
