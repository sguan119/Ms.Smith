import { describe, expect, it } from "vitest";

import lessonPackJson from "../../content/lessons/ml-optimization.lesson-pack.json";
import {
  quadraticDeclaredStateSchema,
  quadraticPatchSchema,
} from "../../lib/benches/quadratic-optimizer";
import {
  loss,
  multipliers,
  optimizerMultipliers,
  optimizerRegime,
  optimizerStep,
  toEigenbasis,
  type OptimizerParameters,
  type Vec2,
} from "../../lib/sim/quadratic";

const presets = new Map(
  lessonPackJson.benches[0].presets.map(({ id, patch }) => [
    id,
    quadraticPatchSchema.parse(patch),
  ]),
);

function declared(presetId: string): OptimizerParameters & { start: Vec2 } {
  const patch = presets.get(presetId);
  if (!patch) throw new Error(`Unknown preset ${presetId}`);
  const merged = quadraticDeclaredStateSchema.parse({
    ...lessonPackJson.benches[0].initialState,
    ...patch,
  });
  return merged;
}

function simulate(presetId: string, steps = 40) {
  const parameters = declared(presetId);
  let point = parameters.start;
  let velocity: Vec2 = [0, 0];
  const points = [point];
  const losses = [loss(point, parameters)];
  for (let index = 0; index < steps; index += 1) {
    const next = optimizerStep(point, velocity, parameters);
    point = next.point;
    velocity = next.velocity;
    points.push(point);
    losses.push(loss(point, parameters));
  }
  return {
    parameters,
    points,
    eigen: points.map((value) => toEigenbasis(value, parameters)),
    initialLoss: loss(parameters.start, parameters),
    finalLoss: loss(point, parameters),
    maxLoss: Math.max(...losses),
  };
}

describe("all nine human-calibrated presets", () => {
  it("round-bowl is a direct isotropic baseline", () => {
    const run = simulate("round-bowl", 10);
    expect(multipliers(run.parameters.eta, run.parameters.lambda)).toEqual([
      0.72, 0.72,
    ]);
    const ratios = [
      run.points.at(-1)![0] / run.points[0][0],
      run.points.at(-1)![1] / run.points[0][1],
    ];
    expect(ratios[0]).toBeCloseTo(ratios[1]);
  });

  it("same-eta-canyon is stable, zigzags fast, and decays slowly", () => {
    const run = simulate("same-eta-canyon", 12);
    const factors = multipliers(run.parameters.eta, run.parameters.lambda);
    expect(factors[0]).toBeLessThan(0);
    expect(Math.abs(factors[0])).toBeLessThan(1);
    expect(factors[1]).toBeGreaterThan(0.9);
    expect(run.eigen[1][0] * run.eigen[2][0]).toBeLessThan(0);
  });

  it("knife-edge preserves high-curvature amplitude", () => {
    const run = simulate("knife-edge", 8);
    expect(multipliers(run.parameters.eta, run.parameters.lambda)[0]).toBe(-1);
    expect(optimizerRegime(run.parameters)).toBe("knife-edge");
    expect(Math.abs(run.eigen.at(-1)![0])).toBeCloseTo(
      Math.abs(run.eigen[0][0]),
    );
  });

  it("barely-unstable grows after crossing the boundary", () => {
    const run = simulate("barely-unstable", 20);
    expect(
      Math.abs(multipliers(run.parameters.eta, run.parameters.lambda)[0]),
    ).toBeGreaterThan(1);
    expect(Math.abs(run.eigen.at(-1)![0])).toBeGreaterThan(
      Math.abs(run.eigen[0][0]),
    );
  });

  it("tiny-but-slow leaves most low-curvature displacement after 40 steps", () => {
    const run = simulate("tiny-but-slow");
    expect(
      Math.abs(run.eigen.at(-1)![1] / run.eigen[0][1]),
    ).toBeGreaterThan(0.6);
  });

  it("momentum-rescue makes substantially more progress than tiny GD", () => {
    const rescued = simulate("momentum-rescue");
    const tiny = simulate("tiny-but-slow");
    expect(rescued.finalLoss / rescued.initialLoss).toBeLessThan(
      tiny.finalLoss / tiny.initialLoss,
    );
  });

  it("momentum-overshoot introduces a new instability", () => {
    const run = simulate("momentum-overshoot");
    expect(run.maxLoss).toBeGreaterThan(run.initialLoss);
    const highDirection = run.eigen.map((point) => point[0]);
    const reversals = highDirection
      .slice(1)
      .filter((value, index) => value * highDirection[index] < 0);
    expect(reversals.length).toBeGreaterThan(8);
  });

  it("eigenbasis preconditioning makes both directions contract equally", () => {
    const run = simulate("diag-preconditioned", 1);
    const ratios = [
      run.eigen[1][0] / run.eigen[0][0],
      run.eigen[1][1] / run.eigen[0][1],
    ];
    expect(ratios[0]).toBeCloseTo(ratios[1], 3);
    expect(ratios[0]).toBeCloseTo(0.3, 3);
    expect(optimizerMultipliers(run.parameters)).toEqual(
      expect.arrayContaining([
        expect.closeTo(0.3, 3),
        expect.closeTo(0.3, 3),
      ]),
    );
    expect(optimizerRegime(run.parameters)).toBe("stable");
  });

  it("screen-basis diagonal scaling fails under rotation", () => {
    const run = simulate("rotated-diag-failure", 1);
    const ratios = [
      run.eigen[1][0] / run.eigen[0][0],
      run.eigen[1][1] / run.eigen[0][1],
    ];
    expect(Math.abs(ratios[0] - ratios[1])).toBeGreaterThan(0.2);
  });
});
