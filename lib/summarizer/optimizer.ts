import type { BenchEvent } from "@/lib/benches/contract";

export const OPTIMIZER_SUMMARY_CONSTANTS = Object.freeze({
  debounceMs: 80,
  mergeGapMs: 450,
  reversalDelta: 0.01,
  dwellMs: 700,
  dwellRadius: 0.025,
  nearCriticalRadius: 0.06,
});

export type OptimizerSemanticEvent =
  | {
      type: "eta-sweep";
      from: number;
      to: number;
      min: number;
      max: number;
      reversals: number;
      reversalNear?: number;
      dwellNear?: number;
      message: string;
    }
  | {
      type: "run";
      message: string;
    }
  | {
      type: "reset" | "preset";
      message: string;
    };

type EtaPoint = Extract<BenchEvent, { type: "drag-eta" }>;

function round(value: number) {
  return Number(value.toFixed(3));
}

function dedupe(points: EtaPoint[]): EtaPoint[] {
  const result: EtaPoint[] = [];
  for (const point of points) {
    const previous = result.at(-1);
    if (
      previous &&
      point.timestamp - previous.timestamp <
        OPTIMIZER_SUMMARY_CONSTANTS.debounceMs
    ) {
      result[result.length - 1] = point;
    } else {
      result.push(point);
    }
  }
  return result;
}

function reversalAnalysis(points: EtaPoint[]) {
  let direction = 0;
  let reversals = 0;
  const turns: number[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const delta = points[index].eta - points[index - 1].eta;
    if (Math.abs(delta) < OPTIMIZER_SUMMARY_CONSTANTS.reversalDelta) continue;
    const nextDirection = Math.sign(delta);
    if (direction && nextDirection !== direction) {
      reversals += 1;
      turns.push(points[index - 1].eta);
    }
    direction = nextDirection;
  }
  const focus = turns.slice(-5).sort((a, b) => a - b);
  const reversalNear =
    focus.length >= 2 ? round(focus[Math.floor(focus.length / 2)]) : undefined;
  return { reversals, reversalNear };
}

function dwell(points: EtaPoint[]): number | undefined {
  for (let start = 0; start < points.length; start += 1) {
    for (let end = points.length - 1; end > start; end -= 1) {
      if (
        points[end].timestamp - points[start].timestamp <
        OPTIMIZER_SUMMARY_CONSTANTS.dwellMs
      ) {
        break;
      }
      const slice = points.slice(start, end + 1);
      const min = Math.min(...slice.map(({ eta }) => eta));
      const max = Math.max(...slice.map(({ eta }) => eta));
      if (max - min <= OPTIMIZER_SUMMARY_CONSTANTS.dwellRadius * 2) {
        return round((min + max) / 2);
      }
    }
  }
  return undefined;
}

function summarizeSweep(points: EtaPoint[]): OptimizerSemanticEvent {
  const values = points.map(({ eta }) => eta);
  const { reversals, reversalNear } = reversalAnalysis(points);
  const dwellNear = dwell(points);
  const from = round(values[0]);
  const to = round(values.at(-1) ?? values[0]);
  const min = round(Math.min(...values));
  const max = round(Math.max(...values));
  const reversalText =
    reversals > 0
      ? `, with ${reversals} reversal${reversals === 1 ? "" : "s"}${
          reversalNear === undefined ? "" : ` near ${reversalNear}`
        }`
      : "";
  const dwellText =
    dwellNear === undefined ? "" : ` and a dwell near ${dwellNear}`;
  return {
    type: "eta-sweep",
    from,
    to,
    min,
    max,
    reversals,
    ...(reversalNear === undefined ? {} : { reversalNear }),
    ...(dwellNear === undefined ? {} : { dwellNear }),
    message: `η was tried from ${from} to ${to} (range ${min}–${max})${reversalText}${dwellText}.`,
  };
}

export function summarizeOptimizerEvents(
  events: readonly BenchEvent[],
): OptimizerSemanticEvent[] {
  const output: OptimizerSemanticEvent[] = [];
  let pending: EtaPoint[] = [];
  const flush = () => {
    const points = dedupe(pending);
    if (points.length > 0) output.push(summarizeSweep(points));
    pending = [];
  };

  for (const event of events) {
    if (event.type === "drag-eta") {
      const previous = pending.at(-1);
      if (
        previous &&
        event.timestamp - previous.timestamp >
          OPTIMIZER_SUMMARY_CONSTANTS.mergeGapMs
      ) {
        flush();
      }
      pending.push(event);
      continue;
    }
    flush();
    if (event.type === "run") {
      output.push({ type: "run", message: "The optimizer run started." });
    } else if (event.type === "reset") {
      output.push({ type: "reset", message: "The optimizer was reset." });
    } else if (event.type === "preset") {
      output.push({
        type: "preset",
        message: `Preset ${event.presetId} was applied.`,
      });
    }
  }
  flush();
  return output;
}
