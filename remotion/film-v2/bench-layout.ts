import { BENCH_SIZE } from "./BenchPanel";
import { BENCH_EXPANDED, BENCH_SLOT } from "./board-content";
import { CUES } from "./cues";
import { boardToPlate, COLUMN_WIDTH } from "./theme";
import { EASE_IN_OUT, ramp } from "./timing";

// Where the bench is at any moment, shared by the board that draws it and the
// cursors that have to point at its controls. One source of truth, so a cursor
// can never end up clicking a slider that has moved.

export const expandAt = (t: number) =>
  ramp(t, CUES.expand, [0, 1], { easing: EASE_IN_OUT }) -
  ramp(t, CUES.collapse, [0, 1], { easing: EASE_IN_OUT });

const COLLAPSED_ZOOM = COLUMN_WIDTH / BENCH_SIZE.width;

export const benchTransform = (t: number) => {
  const expand = expandAt(t);
  return {
    expand,
    left: BENCH_SLOT.left + (BENCH_EXPANDED.left - BENCH_SLOT.left) * expand,
    top: BENCH_SLOT.top + (BENCH_EXPANDED.top - BENCH_SLOT.top) * expand,
    zoom: COLLAPSED_ZOOM + (1 - COLLAPSED_ZOOM) * expand,
  };
};

/** Bench-space point → plate-space point, at time `t`. */
export const benchToPlate = (t: number, x: number, y: number) => {
  const { left, top, zoom } = benchTransform(t);
  return boardToPlate(left + x * zoom, top + y * zoom);
};
