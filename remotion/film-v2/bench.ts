import {
  criticalEta,
  isGdStable,
  loss,
  norm,
  optimizerStep,
  QUADRATIC_CONSTANTS,
  type Vec2,
} from "../../lib/sim/quadratic";
import { CUES, STEP_SECONDS } from "./cues";
import { EASE_IN_OUT, EASE_OUT, ramp } from "./timing";

// The bench in the film runs the product's own solver — lib/sim/quadratic.ts,
// imported, not reimplemented — so every trajectory on screen is the real
// simulation and b18's claim ("everything you just watched is the real
// product") holds for the maths too.
//
// Why these particular numbers. Ms. Smith's dialogue makes one hard physical claim:
// "Past point-two, the steepest direction just can't hold on." The stability
// edge is eta = 2 / lambda_max, so lambda_max must be 10 for that to be true —
// the same curvature the lesson pack's `knife-edge` and `barely-unstable`
// presets use. lambda_2 = 0.5 (the schema's floor) makes the along-valley crawl
// slow enough to actually read as "painfully slow", and start [0, 5.5] puts
// most of the ball's distance in the flat direction while leaving enough in the
// steep one to zigzag. She sets that terrain with one `bench_set_state`, which
// is also why she can say "same step size" — eta never moves for it.
//
// Verified against the solver: 0.14 -> 4 reversals then a 24-step crawl ending
// well short of the floor; 0.165 -> ends ~30% closer; 0.22 -> off plot by step
// five; `momentum-rescue` (the real preset, untouched) settles by step ~28.

export type BenchParams = {
  optimizer: "gd" | "momentum" | "precond";
  eta: number;
  beta: number;
  lambda: Vec2;
  rotation: number;
  start: Vec2;
  showEigenbasis: boolean;
};

/** The lesson pack's `round-bowl` baseline: what the recap left on the bench. */
const ROUND_BOWL: BenchParams = {
  optimizer: "gd",
  eta: 0.14,
  beta: 0,
  lambda: [2, 2],
  rotation: 0,
  start: [4, 3],
  showEigenbasis: true,
};

/** Ms. Smith's one-call terrain change. Same eta, new geometry. */
const CANYON: Pick<BenchParams, "lambda" | "rotation" | "start"> = {
  lambda: [10, 0.5],
  rotation: 28,
  start: [0, 5.5],
};

/** The lesson pack's `momentum-rescue`, applied verbatim. */
const MOMENTUM_RESCUE: BenchParams = {
  optimizer: "momentum",
  eta: 0.055,
  beta: 0.78,
  lambda: [12, 0.6],
  rotation: 28,
  start: [4, 3],
  showEigenbasis: true,
};

export const ETA_STEPS = {
  baseline: 0.14,
  adaPush: 0.165,
  youFirst: 0.18,
  youBreak: 0.22,
} as const;

/** The label in the preset pill, which only ever names a real preset. */
export const presetLabelAt = (t: number) =>
  t >= CUES.presetPick ? "momentum-rescue" : "round-bowl";

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpVec = (a: Vec2, b: Vec2, k: number): Vec2 => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
];

/**
 * The bench's declared state at time `t`. Terrain changes are eased rather than
 * cut so the iso-loss family visibly deforms into the canyon; eta moves on the
 * drag windows, because that is a hand on a slider.
 */
export const benchStateAt = (t: number): BenchParams => {
  const toCanyon = ramp(t, CUES.terrainMorph, [0, 1], { easing: EASE_IN_OUT });
  const toRescue = ramp(t, CUES.terrainMorph2, [0, 1], { easing: EASE_IN_OUT });

  let eta: number = ETA_STEPS.baseline;
  eta = lerp(
    eta,
    ETA_STEPS.adaPush,
    ramp(t, CUES.etaDragMove, [0, 1], { easing: EASE_OUT }),
  );
  eta = lerp(
    eta,
    ETA_STEPS.youFirst,
    ramp(t, CUES.youDragA, [0, 1], { easing: EASE_OUT }),
  );
  eta = lerp(
    eta,
    ETA_STEPS.youBreak,
    ramp(t, CUES.youDragB, [0, 1], { easing: EASE_OUT }),
  );

  const canyon: BenchParams = {
    ...ROUND_BOWL,
    eta,
    lambda: lerpVec(ROUND_BOWL.lambda, CANYON.lambda, toCanyon),
    rotation: lerp(ROUND_BOWL.rotation, CANYON.rotation, toCanyon),
    start: lerpVec(ROUND_BOWL.start, CANYON.start, toCanyon),
  };

  if (toRescue === 0) return canyon;

  return {
    optimizer: toRescue > 0.5 ? "momentum" : "gd",
    eta: lerp(canyon.eta, MOMENTUM_RESCUE.eta, toRescue),
    beta: lerp(0, MOMENTUM_RESCUE.beta, toRescue),
    lambda: lerpVec(canyon.lambda, MOMENTUM_RESCUE.lambda, toRescue),
    rotation: lerp(canyon.rotation, MOMENTUM_RESCUE.rotation, toRescue),
    start: lerpVec(canyon.start, MOMENTUM_RESCUE.start, toRescue),
    showEigenbasis: true,
  };
};

type Run = {
  id: string;
  /** When the ball takes its first step. */
  at: number;
  steps: number;
  stepSeconds: number;
  /** Any change to a control resets the run, exactly as the product does. */
  resetAt: number;
};

const RUNS: Run[] = [
  {
    id: "canyon",
    at: CUES.run1,
    steps: 24,
    stepSeconds: STEP_SECONDS.teaching,
    resetAt: CUES.terrainMorph[0],
  },
  {
    id: "tighter",
    at: CUES.run2,
    steps: 24,
    stepSeconds: STEP_SECONDS.teaching,
    resetAt: CUES.etaDragMove[0],
  },
  {
    id: "break",
    // Nine steps, not more: by then the ball is twice the plot away and the
    // trace reads as an explosion. Run it longer and the polyline degenerates
    // into parallel lines crossing the frame, which reads as noise.
    at: CUES.run3,
    steps: 9,
    stepSeconds: STEP_SECONDS.breaking,
    resetAt: CUES.youDragA[0],
  },
  {
    id: "rescue",
    at: CUES.run4,
    steps: 34,
    stepSeconds: STEP_SECONDS.rescue,
    resetAt: CUES.terrainMorph2[0],
  },
];

export type BenchSnapshot = {
  params: BenchParams;
  /** Points in problem space, oldest first. Always at least the start point. */
  trajectory: Vec2[];
  /** Carried so the orange next-step arrow is right under momentum. */
  velocity: Vec2;
  lossHistory: number[];
  step: number;
  running: boolean;
  /** True once the ball has left the plot for good. */
  offPlot: boolean;
  maxOvershoot: number;
  stable: boolean;
  criticalEta: number;
  runId: string | null;
};

/**
 * Everything the bench UI needs at time `t`, rebuilt from scratch each frame.
 * Remotion renders frames independently and out of order, so there is no state
 * to carry — the run is a pure function of the clock.
 */
export const benchSnapshotAt = (t: number): BenchSnapshot => {
  const params = benchStateAt(t);
  const active = [...RUNS].reverse().find((run) => t >= run.resetAt);
  const stepsTaken =
    active && t >= active.at
      ? Math.min(
          active.steps,
          Math.floor((t - active.at) / active.stepSeconds) + 1,
        )
      : 0;

  // A run's own params are frozen at the moment it started, because in the
  // product any control change rebuilds the run from the new declared state.
  // Before the run starts, the plot follows the live controls instead.
  const from = active && t >= active.at ? benchStateAt(active.at) : params;

  const trajectory: Vec2[] = [[...from.start] as Vec2];
  const lossHistory: number[] = [loss(from.start, from)];
  let point: Vec2 = [...from.start] as Vec2;
  let velocity: Vec2 = [0, 0];
  let maxOvershoot = 0;

  for (let index = 0; index < stepsTaken; index += 1) {
    const previousDistance = norm(point);
    const next = optimizerStep(point, velocity, from);
    point = next.point;
    velocity = next.velocity;
    trajectory.push(point);
    const value = loss(point, from);
    lossHistory.push(Number.isFinite(value) ? value : 1e12);
    maxOvershoot = Math.max(maxOvershoot, norm(point) - previousDistance);
  }

  const running = Boolean(
    active && t >= active.at && stepsTaken < active.steps,
  );

  return {
    params,
    trajectory,
    velocity,
    lossHistory,
    step: stepsTaken,
    running,
    offPlot: norm(point) > QUADRATIC_CONSTANTS.plotExtent,
    maxOvershoot: Math.max(0, maxOvershoot),
    stable: isGdStable(params.eta, params.lambda),
    criticalEta: criticalEta(params.lambda),
    runId: active?.id ?? null,
  };
};

/** Where the eta slider's thumb sits: the product's control is log-scaled. */
export const etaSliderProgress = (eta: number) => {
  const min = Math.log10(QUADRATIC_CONSTANTS.etaMin);
  const max = Math.log10(QUADRATIC_CONSTANTS.etaMax);
  return Math.max(0, Math.min(1, (Math.log10(eta) - min) / (max - min)));
};
