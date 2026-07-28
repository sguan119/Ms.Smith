import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { BenchEvent } from "@/lib/benches/contract";
import { summarizeOptimizerEvents } from "@/lib/summarizer/optimizer";

const drag = (eta: number, timestamp: number): BenchEvent => ({
  type: "drag-eta",
  eta,
  timestamp,
});

describe("Step 7 rehearsal strategies", () => {
  it("keeps the straight η yank semantically distinct from bisection", () => {
    const yank = summarizeOptimizerEvents([
      drag(0.05, 0),
      drag(1.2, 120),
    ])[0];
    const bisection = summarizeOptimizerEvents([
      drag(0.5, 0),
      drag(1.1, 120),
      drag(0.7, 240),
      drag(0.95, 360),
      drag(0.82, 480),
      drag(0.9, 600),
    ])[0];

    expect(yank.type).toBe("eta-sweep");
    expect(bisection.type).toBe("eta-sweep");
    if (yank.type !== "eta-sweep" || bisection.type !== "eta-sweep") return;

    expect(yank).toMatchObject({ min: 0.05, max: 1.2, reversals: 0 });
    expect(bisection.reversals).toBeGreaterThan(2);
    expect(yank.message).not.toBe(bisection.message);
  });

  it("keeps the phone board in flow and removes desktop evidence rails", () => {
    const classroomCss = readFileSync(
      resolve("app/(classroom)/classroom.module.css"),
      "utf8",
    );
    const boardCss = readFileSync(
      resolve("lib/board/render/board.module.css"),
      "utf8",
    );

    expect(classroomCss).toMatch(
      /\.classroom::before,\s*\.classroom::after\s*\{\s*display:\s*none;/,
    );
    expect(boardCss).toContain(
      "height: calc(100vw * 600 / 864) !important;",
    );
  });
});
