import { CUES } from "./cues";
import { PLATE } from "./theme";
import { EASE_CAMERA, ramp } from "./timing";

// The camera does exactly one thing in this film, and it does it once: for five
// acts it sits inside the room at a fixed over-scan, and in Act 5 it pulls out.
// Everything is expressed as "which plate point is at the centre of the frame,
// and at what zoom", so the pull-back never has to know what is on the plate.

const FRAME = { width: 1920, height: 1080 };

/**
 * First-person framing: the plate is scaled so its 1440px width exactly fills
 * the frame, and the anchor is chosen so the app header sits just above the top
 * edge. You are a student at a desk, not a user looking at a window.
 */
const INSIDE = { zoom: FRAME.width / PLATE.width, anchorY: 479 };
/** Pulled out of the classroom: the room is now a lit rectangle in the dark. */
const OUTSIDE = { zoom: 0.86, anchorY: 450 };
/** One board among thousands. */
const FAR = { zoom: 0.085, anchorY: 450 };

export type Camera = {
  zoom: number;
  /** CSS translate applied before the scale, in frame pixels. */
  x: number;
  y: number;
};

export const cameraAt = (t: number): Camera => {
  const out = ramp(t, CUES.pullBack, [0, 1], { easing: EASE_CAMERA });
  const far = ramp(t, CUES.bigPull, [0, 1], { easing: EASE_CAMERA });

  const zoom =
    INSIDE.zoom +
    (OUTSIDE.zoom - INSIDE.zoom) * out +
    (FAR.zoom - OUTSIDE.zoom) * far;
  const anchorY =
    INSIDE.anchorY +
    (OUTSIDE.anchorY - INSIDE.anchorY) * out +
    (FAR.anchorY - OUTSIDE.anchorY) * far;

  return {
    zoom,
    x: FRAME.width / 2 - (PLATE.width / 2) * zoom,
    y: FRAME.height / 2 - anchorY * zoom,
  };
};

/** 0 while we are inside the room, 1 once we are fully out of it. */
export const outsideness = (t: number) =>
  ramp(t, CUES.pullBack, [0, 1], { easing: EASE_CAMERA });
