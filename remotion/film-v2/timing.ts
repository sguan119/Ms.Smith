import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { NARRATION } from "./narration";

// Every cue in this film is written in seconds, because that is the unit the
// voiceover manifest is in: film-v2-narration.json carries a measured
// `startSeconds` and `durationSeconds` per beat, and the mixed master track is
// laid out against exactly those numbers. Frames are an implementation detail
// that only Remotion needs to know about.

export const FPS = 30;
/** How long the film runs. From the manifest, so re-timing the script re-lengths
 *  the composition, the final fade and the music together instead of leaving
 *  three copies of the number to fall out of step. */
export const FILM_SECONDS = NARRATION.durationSeconds;

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.4, 0, 0.2, 1);
/** Overshoots slightly, for things that pop rather than fade. */
export const EASE_POP = Easing.bezier(0.34, 1.56, 0.64, 1);
/** Slow start, long glide — the camera's easing. */
export const EASE_CAMERA = Easing.bezier(0.62, 0, 0.2, 1);

/** Current time in seconds. */
export const useSeconds = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

type RampOptions = {
  easing?: (value: number) => number;
};

/** Interpolate `t` across a [start, end] second window, clamped at both ends. */
export const ramp = (
  t: number,
  window: readonly [number, number],
  range: readonly [number, number] = [0, 1],
  { easing = EASE_OUT }: RampOptions = {},
) =>
  interpolate(t, window as [number, number], range as [number, number], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

/**
 * Fade something in at `start`, hold it, fade it out so it is gone by `end`.
 * Returns 0 outside the window, so callers can skip rendering entirely.
 */
export const window0to1 = (
  t: number,
  start: number,
  end: number,
  fade = 0.4,
) => {
  if (t <= start || t >= end) return 0;
  const attack = Math.min(fade, (end - start) / 2);
  return interpolate(
    t,
    [start, start + attack, end - attack, end],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: EASE_OUT },
  );
};

/** A one-shot 0→1→0 impulse, for ripples, pulses and flashes. */
export const impulse = (t: number, at: number, length: number) => {
  const local = (t - at) / length;
  if (local < 0 || local > 1) return 0;
  return Math.sin(local * Math.PI);
};

/** Deterministic noise; Remotion renders frames out of order, so no Math.random. */
export const hash01 = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
