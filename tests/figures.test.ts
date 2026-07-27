import { describe, expect, it } from "vitest";

import { figureRegistry } from "../lib/figures/registry";

describe("figure registry", () => {
  it("contains all four trusted, expandable figures with stable parts", () => {
    expect(Object.keys(figureRegistry)).toEqual([
      "eigen-direction",
      "multiplier-regime",
      "condition-number-compare",
      "preconditioning-geometry",
    ]);
    for (const registration of Object.values(figureRegistry)) {
      expect(registration.expandable).toBe(true);
      expect(registration.parts.length).toBeGreaterThanOrEqual(3);
      expect(new Set(registration.parts).size).toBe(registration.parts.length);
    }
  });

  it("validates component props at the registry boundary", () => {
    expect(() =>
      figureRegistry["condition-number-compare"].propsSchema.parse({
        kappas: [1, 5, 20],
        stepBudget: 40,
      }),
    ).not.toThrow();
    expect(() =>
      figureRegistry["condition-number-compare"].propsSchema.parse({
        kappas: [1],
        stepBudget: 0,
      }),
    ).toThrow();
  });
});
