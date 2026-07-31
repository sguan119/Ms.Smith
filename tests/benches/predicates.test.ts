import { describe, expect, it } from "vitest";

import {
  quadraticPredicates,
  type QuadraticState,
} from "../../lib/benches/quadratic-optimizer";

function state(patch: Partial<QuadraticState> = {}): QuadraticState {
  return {
    optimizer: "gd",
    eta: 0.1,
    beta: 0,
    lambda: [10, 1],
    rotation: 0,
    start: [1, 1],
    showEigenbasis: true,
    running: false,
    ball: [0.01, 0.01],
    velocity: [0, 0],
    trajectory: [[1, 1], [0.01, 0.01]],
    lossHistory: [10, 0.05],
    eigenHistory: [[1, 1], [0.01, 0.01]],
    updateDirections: [],
    initialLoss: 10,
    step: 30,
    pathLength: 2,
    maxOvershoot: 0,
    everDiverged: false,
    ...patch,
  };
}

const truthTable = [
  {
    name: "converged",
    value: state(),
    expected: {
      "converged-within": true,
      "converged-near-critical": false,
      diverged: false,
      oscillating: false,
      zigzag: false,
    },
  },
  {
    name: "near critical and converged",
    value: state({ eta: 0.19 }),
    expected: {
      "converged-within": true,
      "converged-near-critical": true,
      diverged: false,
      oscillating: false,
      zigzag: false,
    },
  },
  {
    name: "on the line",
    value: state({
      eta: 0.2,
      step: 12,
      lossHistory: [10, 8],
      eigenHistory: [[1, 0], [-1, 0], [1, 0], [-1, 0], [1, 0], [-1, 0]],
      trajectory: [[1, 0], [-1, 0], [1, 0], [-1, 0], [1, 0], [-1, 0]],
    }),
    expected: {
      "converged-within": false,
      "converged-near-critical": false,
      diverged: false,
      oscillating: true,
      zigzag: false,
    },
  },
  {
    name: "diverged",
    value: state({
      eta: 0.21,
      everDiverged: true,
      lossHistory: [10, 12, 15],
      trajectory: [[1, 0], [1.1, 0], [1.3, 0], [1.6, 0]],
    }),
    expected: {
      "converged-within": false,
      "converged-near-critical": false,
      diverged: true,
      oscillating: false,
      zigzag: false,
    },
  },
  {
    name: "zigzag",
    value: state({
      lossHistory: [10, 4],
      updateDirections: [
        [1, 0],
        [-1, 0.1],
        [1, -0.1],
        [-1, 0.1],
        [1, -0.1],
      ],
    }),
    expected: {
      "converged-within": false,
      "converged-near-critical": false,
      diverged: false,
      oscillating: false,
      zigzag: true,
    },
  },
] as const;

describe("quadratic optimizer predicate truth table", () => {
  for (const row of truthTable) {
    it(row.name, () => {
      for (const [predicateId, expected] of Object.entries(row.expected)) {
        expect(
          quadraticPredicates[predicateId as keyof typeof quadraticPredicates](
            row.value,
          ),
          predicateId,
        ).toBe(expected);
      }
    });
  }

  it("rejects malformed state rather than guessing", () => {
    for (const predicate of Object.values(quadraticPredicates)) {
      expect(predicate({ eta: "large" })).toBe(false);
    }
  });

  it("treats the displayed 0.180 threshold as near-critical", () => {
    expect(
      quadraticPredicates["converged-near-critical"](
        state({ eta: 0.1799 }),
      ),
    ).toBe(true);
  });
});
