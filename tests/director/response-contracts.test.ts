import { describe, expect, it } from "vitest";

import {
  completeDirectedCounterexample,
  enforceVerbatimConfirmedPrediction,
} from "@/lib/director/response-contracts";

describe("Director response contracts", () => {
  it("keeps a confirmed prediction byte-for-byte in the student's language", () => {
    const response = enforceVerbatimConfirmedPrediction(
      {
        beatId: "beat-round-bowl",
        toolCalls: [],
        conclusions: ["I recorded your prediction."],
        diagnosis: "m-small-always-safe",
        confirmedPrediction: "越小越好",
      },
      [
        {
          role: "student",
          text: "A smaller learning rate is always safer and better.",
          timestamp: 1,
        },
      ],
    );

    expect(response.confirmedPrediction).toBe(
      "A smaller learning rate is always safer and better.",
    );
  });

  it("completes the safe-learning-rate counterexample with its challenge", () => {
    const response = completeDirectedCounterexample(
      {
        beatId: "beat-round-bowl",
        toolCalls: [
          {
            callId: "canyon",
            name: "bench_preset",
            arguments: {
              benchId: "quadratic-optimizer",
              presetId: "tiny-but-slow",
              misconceptionId: "m-small-always-safe",
              rationale: "Stable can still be inefficient.",
            },
          },
        ],
        conclusions: [],
      },
      { boards: [{ elements: [] }] },
    );

    expect(response.toolCalls.map((call) => call.name)).toEqual([
      "bench_preset",
      "board_add",
    ]);
    expect(response.toolCalls[1].arguments).toEqual({
      elementId: "ch-canyon-wall",
    });
  });

  it("does not duplicate a challenge already returned or boarded", () => {
    const base = {
      beatId: "beat-round-bowl",
      conclusions: [],
      toolCalls: [
        {
          callId: "canyon",
          name: "bench_preset",
          arguments: {
            benchId: "quadratic-optimizer",
            presetId: "tiny-but-slow",
            misconceptionId: "m-small-always-safe",
          },
        },
        {
          callId: "challenge",
          name: "board_add",
          arguments: { elementId: "ch-canyon-wall" },
        },
      ],
    };
    expect(
      completeDirectedCounterexample(base, { boards: [] }).toolCalls,
    ).toHaveLength(2);
    expect(
      completeDirectedCounterexample(
        { ...base, toolCalls: base.toolCalls.slice(0, 1) },
        { boards: [{ elements: [{ elementId: "ch-canyon-wall" }] }] },
      ).toolCalls,
    ).toHaveLength(1);
  });
});
