import { describe, expect, it } from "vitest";

import lessonPackJson from "../../content/lessons/ml-optimization.lesson-pack.json";
import {
  QUADRATIC_CONSTANTS,
  norm,
  toEigenbasis,
} from "../../lib/sim/quadratic";
import {
  benchSnapshotAt,
  benchStateAt,
  ETA_STEPS,
} from "../../remotion/film-v2/bench";
import { CUES, STEP_SECONDS } from "../../remotion/film-v2/cues";

// The demo film's dialogue is recorded audio: it cannot be edited to match the
// bench. So the bench has to keep matching it. Each test here is one thing Ms. Smith
// or Sam says out loud, checked against what the bench actually does — if a
// curvature or an eta is ever retuned for looks, this is what fails.

/** A moment after a run has taken all of its steps. */
const afterRun = (startsAt: number, steps: number, stepSeconds: number) =>
  startsAt + steps * stepSeconds + 0.05;

const canyonRunEnd = afterRun(CUES.run1, 24, STEP_SECONDS.teaching);
const tighterRunEnd = afterRun(CUES.run2, 24, STEP_SECONDS.teaching);
const breakRunEnd = afterRun(CUES.run3, 9, STEP_SECONDS.breaking);
const rescueRunEnd = afterRun(CUES.run4, 34, STEP_SECONDS.rescue);

describe('"Past point-two, the steepest direction just can\'t hold on"', () => {
  it("puts the stability edge at exactly 0.2 on the canyon terrain", () => {
    // eta_crit = 2 / lambda_max, so this is the whole reason lambda_max is 10.
    expect(benchSnapshotAt(canyonRunEnd).criticalEta).toBeCloseTo(0.2, 6);
  });

  it("keeps the student's first value under the edge and the second past it", () => {
    expect(ETA_STEPS.youFirst).toBeLessThan(0.2);
    expect(ETA_STEPS.youBreak).toBeGreaterThan(0.2);
  });
});

describe('"Same step size… new terrain"', () => {
  it("changes curvature without touching eta", () => {
    const before = benchStateAt(CUES.terrainMorph[0] - 0.1);
    const after = benchStateAt(CUES.terrainMorph[1] + 0.1);
    expect(after.eta).toBeCloseTo(before.eta, 6);
    expect(after.eta).toBeCloseTo(ETA_STEPS.baseline, 6);
    expect(after.lambda).not.toEqual(before.lambda);
  });
});

describe('"It\'s stable… just painfully slow"', () => {
  const snapshot = benchSnapshotAt(canyonRunEnd);

  it("is stable", () => {
    expect(snapshot.stable).toBe(true);
    expect(snapshot.offPlot).toBe(false);
  });

  it("zigzags: the steep direction reverses across the valley", () => {
    // The zigzag lives along the steep eigendirection, not along screen x, so
    // count reversals of the first eigen coordinate — that is the thing Ms. Smith is
    // pointing at, and the thing the projection then draws.
    const steep = snapshot.trajectory
      .slice(0, 6)
      .map((point) => Math.sign(toEigenbasis(point, snapshot.params)[0]));
    const flips = steep.reduce(
      (count, sign, index) =>
        index > 0 && sign !== 0 && sign !== steep[index - 1] ? count + 1 : count,
      0,
    );
    expect(flips).toBeGreaterThanOrEqual(3);
  });

  it("has not reached the floor after all 24 steps", () => {
    // Slow enough to still be visibly short of the origin on a +/-6 plot.
    expect(norm(snapshot.trajectory[snapshot.trajectory.length - 1])).toBeGreaterThan(
      0.5,
    );
  });
});

describe('"Push the step size up a touch… and the path tightens"', () => {
  it("pushes eta up", () => {
    expect(ETA_STEPS.adaPush).toBeGreaterThan(ETA_STEPS.baseline);
    expect(ETA_STEPS.adaPush).toBeLessThan(benchSnapshotAt(CUES.run2).criticalEta);
  });

  it("closes on the floor more than the run before it, in the same 24 steps", () => {
    const before = benchSnapshotAt(canyonRunEnd);
    const after = benchSnapshotAt(tighterRunEnd);
    expect(before.step).toBe(after.step);
    expect(norm(after.trajectory[after.trajectory.length - 1])).toBeLessThan(
      norm(before.trajectory[before.trajectory.length - 1]) * 0.85,
    );
  });
});

describe('"There — you found the edge"', () => {
  const snapshot = benchSnapshotAt(breakRunEnd);

  it("diverges and leaves the plot", () => {
    expect(snapshot.stable).toBe(false);
    expect(snapshot.offPlot).toBe(true);
  });

  it("is off the plot in time for the flash cue", () => {
    const atFlash = benchSnapshotAt(CUES.breakFlash);
    expect(atFlash.offPlot).toBe(true);
  });

  it("stops before the trace degenerates into parallel lines", () => {
    // Nine steps: far enough out to read as an explosion, not so far that
    // consecutive points are both hundreds of units off screen.
    const last = snapshot.trajectory[snapshot.trajectory.length - 1];
    expect(norm(last)).toBeGreaterThan(QUADRATIC_CONSTANTS.plotExtent);
    expect(norm(last)).toBeLessThan(QUADRATIC_CONSTANTS.plotExtent * 6);
  });
});

describe('"Momentum to the rescue"', () => {
  const snapshot = benchSnapshotAt(rescueRunEnd);
  const preset = lessonPackJson.benches[0].presets.find(
    ({ id }) => id === "momentum-rescue",
  );

  it("applies the lesson pack's own preset, verbatim", () => {
    expect(preset).toBeDefined();
    expect(snapshot.params.optimizer).toBe("momentum");
    expect(snapshot.params.eta).toBeCloseTo(preset!.patch.eta as number, 6);
    expect(snapshot.params.beta).toBeCloseTo(preset!.patch.beta as number, 6);
    expect(snapshot.params.lambda[0]).toBeCloseTo(
      (preset!.patch.lambda as number[])[0],
      6,
    );
    expect(snapshot.params.lambda[1]).toBeCloseTo(
      (preset!.patch.lambda as number[])[1],
      6,
    );
  });

  it("settles at the floor", () => {
    expect(snapshot.offPlot).toBe(false);
    expect(norm(snapshot.trajectory[snapshot.trajectory.length - 1])).toBeLessThan(
      0.2,
    );
  });
});

describe("the run schedule", () => {
  it("resets the plot whenever a control moves, as the product does", () => {
    // Ms. Smith's drag wipes her own canyon run before the re-run draws.
    const midDrag = benchSnapshotAt(CUES.etaDragMove[0] + 0.2);
    expect(midDrag.step).toBe(0);
    expect(midDrag.trajectory).toHaveLength(1);
  });

  it("has every run finish before the film pulls out of the room", () => {
    expect(rescueRunEnd).toBeLessThan(CUES.pullBack[0]);
  });
});
