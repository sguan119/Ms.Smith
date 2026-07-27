import { describe, expect, it } from "vitest";

import type { BenchEvent } from "../lib/benches/contract";
import { summarizeOptimizerEvents } from "../lib/summarizer/optimizer";

const drag = (eta: number, timestamp: number): BenchEvent => ({
  type: "drag-eta",
  eta,
  timestamp,
});

describe("optimizer summarizer", () => {
  it("debounces random high-frequency dragging and reports its interval", () => {
    const events = [
      drag(0.1, 0),
      drag(0.11, 20),
      drag(0.4, 110),
      drag(0.22, 210),
      drag(0.65, 310),
      drag(0.3, 410),
      drag(0.8, 510),
    ];
    const [summary] = summarizeOptimizerEvents(events);

    expect(summary.type).toBe("eta-sweep");
    if (summary.type !== "eta-sweep") return;
    expect(summary.min).toBe(0.11);
    expect(summary.max).toBe(0.8);
    expect(summary.reversals).toBeGreaterThanOrEqual(3);
    expect(summary.message).toContain("reversals");
  });

  it("recognizes a back-and-forth bisection strategy near the boundary", () => {
    const events = [
      drag(0.5, 0),
      drag(1.1, 120),
      drag(0.8, 240),
      drag(1.0, 360),
      drag(0.9, 480),
      drag(0.97, 600),
      drag(0.94, 720),
      drag(0.96, 840),
    ];
    const [summary] = summarizeOptimizerEvents(events);

    expect(summary.type).toBe("eta-sweep");
    if (summary.type !== "eta-sweep") return;
    expect(summary.reversals).toBe(6);
    expect(summary.reversalNear).toBeCloseTo(0.94, 2);
    expect(summary.min).toBe(0.5);
    expect(summary.max).toBe(1.1);
    expect(summary.message).toMatch(/0\.5.*1\.1.*6 reversals/);
  });

  it("detects a sustained dwell and merges adjacent eta intervals", () => {
    const events = [
      drag(0.96, 0),
      drag(0.99, 200),
      drag(1.0, 400),
      drag(0.98, 600),
      drag(0.99, 800),
      { type: "run", timestamp: 900 } as const,
    ];
    const summaries = summarizeOptimizerEvents(events);

    expect(summaries).toHaveLength(2);
    expect(summaries[0].type).toBe("eta-sweep");
    if (summaries[0].type !== "eta-sweep") return;
    expect(summaries[0].dwellNear).toBeCloseTo(0.98, 2);
    expect(summaries[0].message).toContain("dwell near");
    expect(summaries[1]).toEqual({
      type: "run",
      message: "The optimizer run started.",
    });
  });

  it("does not merge separate drags across the frozen gap threshold", () => {
    const summaries = summarizeOptimizerEvents([
      drag(0.1, 0),
      drag(0.2, 100),
      drag(0.8, 1000),
      drag(0.9, 1100),
    ]);
    expect(summaries).toHaveLength(2);
  });
});
