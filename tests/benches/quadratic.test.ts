import { describe, expect, it } from "vitest";

import {
  criticalEta,
  gradient,
  loss,
  optimizerStep,
  toEigenbasis,
  type Vec2,
} from "../../lib/sim/quadratic";

describe("shared quadratic simulation", () => {
  it("uses the same rotated Hessian math for loss, gradient, and updates", () => {
    const parameters = {
      optimizer: "gd" as const,
      eta: 0.1,
      beta: 0,
      lambda: [10, 1] as const,
      rotation: 28,
    };
    const point: Vec2 = [4, 3];
    const currentGradient = gradient(point, parameters);
    const next = optimizerStep(point, [0, 0], parameters);

    expect(next.gradient).toEqual(currentGradient);
    expect(next.point[0]).toBeCloseTo(point[0] - 0.1 * currentGradient[0]);
    expect(next.point[1]).toBeCloseTo(point[1] - 0.1 * currentGradient[1]);
    expect(loss(next.point, parameters)).toBeLessThan(loss(point, parameters));
  });

  it("puts the GD knife edge exactly at eta = 2/lambda max", () => {
    const parameters = {
      optimizer: "gd" as const,
      eta: criticalEta([10, 1]),
      beta: 0,
      lambda: [10, 1] as const,
      rotation: 28,
    };
    const first: Vec2 = [4, 3];
    const next = optimizerStep(first, [0, 0], parameters).point;
    const before = toEigenbasis(first, parameters);
    const after = toEigenbasis(next, parameters);

    expect(after[0]).toBeCloseTo(-before[0]);
    expect(Math.abs(after[0])).toBeCloseTo(Math.abs(before[0]));
  });

  it("preconditioning in the eigenbasis flattens the effective scales", () => {
    const parameters = {
      optimizer: "precond" as const,
      eta: 0.7,
      beta: 0,
      lambda: [12, 0.6] as const,
      rotation: 28,
      precondBasis: "eigen" as const,
      precondDiag: [1 / 12, 1 / 0.6] as const,
    };
    const before = toEigenbasis([4, 3], parameters);
    const after = toEigenbasis(
      optimizerStep([4, 3], [0, 0], parameters).point,
      parameters,
    );
    expect(after[0] / before[0]).toBeCloseTo(0.3);
    expect(after[1] / before[1]).toBeCloseTo(0.3);
  });
});
