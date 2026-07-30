import { beatEnd, beatStart } from "./narration";
import { FILM_SECONDS } from "./timing";

/**
 * The staging schedule, in seconds, cued off the script rather than off hard
 * numbers: every mark is written relative to the beat it has to land under, so
 * re-recording the narration (which rewrites `startSeconds` and the measured
 * `durationSeconds` in film-v2-narration.json) re-times the room with it.
 *
 * Read this file top to bottom and you have the whole film.
 */

const wakeCall = beatStart("wake-call");
const wakeTease = beatStart("wake-tease");
const morph = beatStart("morph");
const reveal = beatStart("reveal");
const recapA = beatStart("recap-a");
const benchExpand = beatStart("bench-expand");
const canyonSetup = beatStart("canyon-setup");
const canyonRead = beatStart("canyon-read");
const etaDrag = beatStart("eta-drag");
const handoff = beatStart("handoff");
const breakTry = beatStart("break-try");
const breakOops = beatStart("break-oops");
const rescueRead = beatStart("rescue-read");
const rescueFix = beatStart("rescue-fix");
const exit = beatStart("exit");
const outroWhy = beatStart("outro-why");
const outroHow = beatStart("outro-how");
const outroVision = beatStart("outro-vision");

export const CUES = {
  // --- Act 1, waking up ----------------------------------------------------
  /**
   * The lids part: two ellipses of blurred, chalky room. This starts on the tail
   * of her second "Sam." rather than after it — the beat carries 0.4s of silence
   * at its end, and waiting out all of it turned the opening into a queue of
   * things taking their turn.
   */
  eyesCrack: [beatEnd("wake-call") - 0.45, beatEnd("wake-call") + 0.15] as const,
  /** Two fast blinks. The lid drops and snaps back; between them, nothing moves. */
  blink1: [beatEnd("wake-call") + 0.28, beatEnd("wake-call") + 0.6] as const,
  blink2: [beatEnd("wake-call") + 0.72, beatEnd("wake-call") + 1.04] as const,
  /** The ellipses widen past the edge of the frame: the eyes are properly open. */
  eyesOpen: [wakeTease - 0.85, wakeTease + 0.25] as const,
  /** And the world pulls into focus under "Morning." */
  focus: [wakeTease + 0.05, wakeTease + 1.5] as const,
  /**
   * Chalk draws itself in while the eyes are still swimming. It has to be
   * finished, and then *seen* finished, before it can come apart — so it ends
   * three quarters of a second ahead of the morph rather than against her line.
   * Move `morph` and the drawing hurries to keep up; close this gap and the
   * sketch completes on the same frame it starts dissolving, which reads as a
   * glitch rather than as a drawing.
   */
  chalkDraw: [wakeCall + 2.4, morph - 0.75] as const,

  // --- Act 1, the morph ----------------------------------------------------
  // Half a second after she stops teasing him, and then quick: this used to take
  // 3.4s and sat behind a four-second hold, and the two together read as the
  // film waiting for something rather than doing it.
  /** Her line work loses its grip and becomes dust. */
  dissolve: [morph, morph + 0.95] as const,
  /** The dust gathers. */
  converge: [morph + 0.75, morph + 1.8] as const,
  /** The orb takes hold — then everything stops for a beat. */
  orbForm: [morph + 1.6, morph + 2.25] as const,

  // --- Act 2, the room shows itself ---------------------------------------
  orbFlight: [reveal + 0.15, reveal + 1.75] as const,
  /** The chalk sketch cross-fades to the real board surface. */
  boardSwap: [reveal + 1.3, reveal + 2.9] as const,
  /** Header, rails and conversation strip fade up around the board. */
  chromeIn: [reveal + 1.7, reveal + 3.4] as const,
  msSmithCursorIn: reveal + 3.3,
  youCursorIn: reveal + 3.95,
  memojiIn: reveal + 4.7,

  // --- Act 3, the recap ---------------------------------------------------
  /** Seven cards, left column top to bottom then right, one per board_add. */
  cardsFrom: recapA + 0.6,
  cardStagger: 0.72,

  // --- Act 4, the bench ---------------------------------------------------
  chip1: [benchExpand + 0.6, benchExpand + 5.5] as const,
  msSmithToBench: [benchExpand + 1.1, benchExpand + 2.5] as const,
  expandClick: benchExpand + 2.65,
  expand: [benchExpand + 2.85, benchExpand + 4.35] as const,

  /** "…new terrain": one bench_set_state, no dragging. */
  terrainBadge: canyonSetup + 0.8,
  terrainMorph: [canyonSetup + 0.9, canyonSetup + 1.6] as const,
  msSmithToRun1: [canyonSetup + 1.6, canyonSetup + 2.2] as const,
  runClick1: canyonSetup + 2.3,
  run1: canyonSetup + 2.5,

  chip2: [etaDrag + 0.45, etaDrag + 5.1] as const,
  msSmithToEta: [etaDrag + 0.5, etaDrag + 1.35] as const,
  /** She talks while she drags; the ellipsis in the line is this window. */
  etaDragMove: [etaDrag + 1.4, etaDrag + 2.55] as const,
  runClick2: etaDrag + 2.8,
  run2: etaDrag + 2.95,

  chip3: [handoff + 0.65, handoff + 5.25] as const,
  /** Her cursor goes back to the orb; yours takes the slider. */
  msSmithRetreat: [handoff + 0.9, handoff + 2.15] as const,
  youToEta: [handoff + 2.3, handoff + 3.5] as const,

  /** "point one eight…" then "point two two—", two separate grabs. */
  youDragA: [breakTry + 0.1, breakTry + 1.2] as const,
  youDragB: [breakTry + 1.65, breakTry + 2.9] as const,
  runClick3: breakTry + 3.15,
  run3: breakTry + 3.3,
  /** The step the ball leaves the plot on — the one moment the frame reacts. */
  breakFlash: breakTry + 3.8,

  chip4: [rescueRead + 0.45, rescueRead + 6.05] as const,
  highlightBadge: rescueRead + 0.6,
  highlight: [rescueRead + 0.75, rescueRead + 1.75] as const,
  highlightEnd: rescueFix + 0.5,

  /** The one place she reaches for a lesson-pack preset by name. */
  presetOpen: rescueFix + 0.7,
  presetPick: rescueFix + 1.5,
  presetApply: rescueFix + 1.6,
  terrainMorph2: [rescueFix + 1.65, rescueFix + 2.6] as const,
  runClick4: rescueFix + 2.75,
  run4: rescueFix + 2.9,

  // --- Act 5, the last thing she says -------------------------------------
  /** The bench folds back into its slot before the board is wiped. */
  collapse: [exit + 0.85, exit + 2.05] as const,
  cursorsOut: [exit + 0.95, exit + 2.0] as const,
  erase: [exit + 2.15, exit + 5.95] as const,
  /** The first and only time the camera moves. */
  pullBack: [exit + 0.75, exit + 6.95] as const,
  memojiOut: [exit + 4.75, exit + 5.95] as const,

  // --- Act 6, the voice from outside --------------------------------------
  whyWrite: [outroWhy + 0.5, outroWhy + 7.2] as const,
  whyFigure: outroWhy + 4.4,
  whyFootnote: outroWhy + 5.6,
  whyDim: [outroHow + 0.3, outroHow + 1.3] as const,
  howSketch: [outroHow + 0.6, outroHow + 7.3] as const,
  /** One board becomes a thousand. */
  bigPull: [outroVision + 0.25, outroVision + 5.85] as const,
  fieldIn: [outroVision + 1.25, outroVision + 5.15] as const,
  logoIn: [outroVision + 5.25, outroVision + 6.85] as const,
  fadeOut: [FILM_SECONDS - 0.8, FILM_SECONDS] as const,
} as const;

/** Frames a single optimiser step is held for. Deliberately a touch slower than
 *  the product's 90ms so a 24-step run is readable, and faster on the blow-up. */
export const STEP_SECONDS = { teaching: 0.135, breaking: 0.1, rescue: 0.105 };
