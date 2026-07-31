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
   * of her second "Sam." rather than after it. The clip no longer carries the
   * 0.4s of trailing silence the OpenAI take had — "Sam." runs to within 0.03s
   * of the file's end — so `beatEnd` *is* the tail now, and the offsets below
   * are measured from the word rather than from a pad that no longer exists.
   */
  eyesCrack: [beatEnd("wake-call") - 0.25, beatEnd("wake-call") + 0.35] as const,
  /** Two fast blinks. The lid drops and snaps back; between them, nothing moves. */
  blink1: [beatEnd("wake-call") + 0.45, beatEnd("wake-call") + 0.63] as const,
  blink2: [beatEnd("wake-call") + 0.69, beatEnd("wake-call") + 0.87] as const,
  /**
   * The ellipses widen past the edge of the frame: the eyes are properly open.
   * Chained off the end of "Sam." rather than off her next line, so the whole
   * crack → blink → open sequence stays in order no matter how tight the pause
   * in front of "Morning." gets. It now lands just under it: he is opening his
   * eyes as she speaks, instead of sitting there awake waiting for her.
   */
  eyesOpen: [beatEnd("wake-call") + 0.95, beatEnd("wake-call") + 1.75] as const,
  /**
   * And the world pulls into focus — starting once the lids are actually moving
   * apart, not before. "Morning." sits at 0.20–0.63 into the tease and "Good
   * dream?" at 1.34–1.94, so this runs the length of the line and settles under
   * the second half of it.
   */
  focus: [wakeTease + 0.55, wakeTease + 2.1] as const,
  /**
   * Chalk draws itself in while the eyes are still swimming. It has to be
   * finished, and then *seen* finished, before it can come apart — so it ends
   * three quarters of a second ahead of the morph rather than against her line.
   * Move `morph` and the drawing hurries to keep up; close this gap and the
   * sketch completes on the same frame it starts dissolving, which reads as a
   * glitch rather than as a drawing.
   */
  chalkDraw: [wakeCall + 2.0, morph - 0.75] as const,

  // --- Act 1, the morph ----------------------------------------------------
  // Half a second after she stops teasing him, and then quick. This used to take
  // 3.4s, then 2.25s, and is now 1.55s: it is a transition between two things
  // the audience wants to see, not one of them, and every version that lingered
  // read as the film waiting for something rather than doing it. The three
  // windows overlap heavily on purpose — dust is still coming off her while the
  // first of it is already gathering, which is what stops a fast morph from
  // reading as three short animations queued up.
  /** Her line work loses its grip and becomes dust. */
  dissolve: [morph, morph + 0.6] as const,
  /** The dust gathers. */
  converge: [morph + 0.45, morph + 1.1] as const,
  /** The orb takes hold — then everything stops for a beat. */
  orbForm: [morph + 1.0, morph + 1.55] as const,

  // --- Act 2, the room shows itself ---------------------------------------
  // Sped up with the morph, and by the same argument: the board arriving is the
  // payoff, so the arriving should not take longer than the looking. The whole
  // materialise runs 2.9s: 4.7s, then 3.7s, and now this. What kept coming out
  // slow was the tail — three things (her cursor, your cursor, the memoji)
  // arriving one at a time after the board had already landed. They now overlap
  // the chrome fading up instead of queueing behind it, which is the only part
  // of this stretch a viewer reads as furniture rather than as the reveal.
  orbFlight: [reveal + 0.15, reveal + 1.3] as const,
  /** The chalk sketch cross-fades to the real board surface. */
  boardSwap: [reveal + 0.95, reveal + 1.9] as const,
  /** Header, rails and conversation strip fade up around the board. */
  chromeIn: [reveal + 1.15, reveal + 2.2] as const,
  msSmithCursorIn: reveal + 1.95,
  youCursorIn: reveal + 2.4,
  memojiIn: reveal + 2.9,

  // --- Act 3, the recap ---------------------------------------------------
  /** Seven cards, left column top to bottom then right, one per board_add. */
  cardsFrom: recapA + 0.6,
  cardStagger: 0.72,

  // --- Act 4, the bench ---------------------------------------------------
  // Every number in this act is a distance *into* a spoken line, so it is only
  // as good as the take it was measured against. These are measured off the
  // ElevenLabs clips in public/video/film-v2-voiceover-11labs/ — the phrase
  // boundaries quoted in the comments come from
  //   ffmpeg -i <clip> -af silencedetect=noise=-38dB:d=0.16 -f null -
  // Re-record a line and re-run that against it before trusting these again: a
  // longer take does not slide these along with it, it slides the words out
  // from under them.

  /** "Words stop helping right about here." 0.00–2.53 · "…Let me show you."
   *  3.47–4.16. The click belongs on the second half, not in the pause. */
  chip1: [benchExpand + 0.6, benchExpand + 6.4] as const,
  msSmithToBench: [benchExpand + 2.3, benchExpand + 3.7] as const,
  expandClick: benchExpand + 3.8,
  expand: [benchExpand + 3.95, benchExpand + 5.45] as const,

  /** "Same step size." 0.18–1.46 · "New terrain." 1.82–2.67 · "Watch the ball."
   *  3.36–4.14. One bench_set_state on the middle phrase, no dragging. */
  terrainBadge: canyonSetup + 1.9,
  terrainMorph: [canyonSetup + 1.95, canyonSetup + 2.75] as const,
  msSmithToRun1: [canyonSetup + 2.85, canyonSetup + 3.45] as const,
  runClick1: canyonSetup + 3.55,
  run1: canyonSetup + 3.7,

  /** "Push the step size up a touch…" 0.00–1.87 · "and the path tightens."
   *  2.77–4.00. */
  chip2: [etaDrag + 0.45, etaDrag + 5.2] as const,
  msSmithToEta: [etaDrag + 0.6, etaDrag + 1.75] as const,
  /** She talks while she drags; the ellipsis in the line is this window, and it
   *  is now the measured silence rather than an approximation of it. */
  etaDragMove: [etaDrag + 1.87, etaDrag + 2.75] as const,
  runClick2: etaDrag + 2.85,
  run2: etaDrag + 3.0,

  /** "Your turn." 0.45–1.03 · "Push eta higher." 1.64–3.00 · "Go on — break
   *  something." 4.05–6.65. */
  chip3: [handoff + 0.65, handoff + 6.9] as const,
  /** Her cursor goes back to the orb while she hands it over; yours takes the
   *  slider under "Go on — break something", so the invitation and the hand
   *  arriving are the same moment rather than five seconds apart. */
  msSmithRetreat: [handoff + 0.9, handoff + 2.15] as const,
  youToEta: [handoff + 3.6, handoff + 5.0] as const,

  /** "Okay..." 0.00–1.10 · "point one eight..." 1.32–2.82 · "point two two—"
   *  3.60–5.43, cut off by the blow-up. Two separate grabs. */
  youDragA: [breakTry + 1.1, breakTry + 2.3] as const,
  youDragB: [breakTry + 3.35, breakTry + 4.6] as const,
  runClick3: breakTry + 4.75,
  run3: breakTry + 4.9,
  /** The step the ball leaves the plot on — the one moment the frame reacts.
   *  Lands on the em-dash that ends "point two two—". */
  breakFlash: breakTry + 5.4,

  /** "There— you found the edge." 0.00–1.53 · "Past point two, the steep
   *  direction can't hold." 2.08–5.51. The region highlight is what "past point
   *  two" refers to, so it cannot arrive a second and a half early. */
  chip4: [rescueRead + 0.45, rescueRead + 6.05] as const,
  highlightBadge: rescueRead + 1.95,
  highlight: [rescueRead + 2.1, rescueRead + 3.1] as const,
  highlightEnd: rescueFix + 0.5,

  /** The one place she reaches for a lesson-pack preset by name.
   *  "Momentum to the rescue..." 0.00–1.51 · "That edge you hit?" 2.53–3.32 ·
   *  "The stability boundary." 3.87–4.95 · "You found it yourself." 5.56–6.66.
   *  These already sat where they belong in the new take: the preset is picked
   *  on the end of "Momentum to the rescue", and run4 (34 × 0.105s) finishes at
   *  +6.05 — just as she gets to "yourself". */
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
  /** The panel's whole life. "…of STEM students / walk away early." writes from
   *  the head of this window to `whyFigure`. */
  whyWrite: [outroWhy + 0.5, outroWhy + 14.2] as const,
  /** The chalk "48%" pops as the narrator says "forty-eight percent" — measured
   *  at 3.94 into outro-why.mp3. */
  whyFigure: outroWhy + 4.0,
  whyFootnote: outroWhy + 5.2,
  /**
   * The two lines under the figure — "Not because they aren't smart — because
   * nothing stopped for them." — written across the two sentences that say
   * exactly that: 9.43–10.76 and 11.40–14.11 into outro-why.mp3. They used to
   * end at +8.6, which finished the chalk a full second before the narrator
   * started the sentence and then held it, written, for the six seconds she
   * spent saying it.
   */
  whySub: [outroWhy + 9.4, outroWhy + 14.2] as const,
  whyDim: [outroHow + 0.3, outroHow + 1.3] as const,
  howSketch: [outroHow + 0.6, outroHow + 7.3] as const,
  // The last line is two sentences and they want two different pictures, in
  // that order: "Ms. Smith. A teacher who stops for you." is the name, and
  // "…And for the classrooms that never had one — we're bringing a teacher
  // there." is the scale. These used to run the other way round — the field
  // bloomed under the name and the wordmark landed two and a half seconds after
  // the words on it had been spoken, over a clause about somewhere else. Each
  // window below is measured against a pause in outro-vision.mp3, so re-record
  // that line and these want re-measuring with it (silencedetect at -38dB).
  /** The camera leaves, under "Ms. Smith." */
  bigPull: [outroVision + 0.3, outroVision + 4.6] as const,
  /** The wordmark writes on across "A teacher who stops for you." */
  logoIn: [outroVision + 1.7, outroVision + 3.3] as const,
  /** One board becomes a thousand, on the classrooms that never had one. */
  fieldIn: [outroVision + 3.5, outroVision + 6.9] as const,
  fadeOut: [FILM_SECONDS - 0.8, FILM_SECONDS] as const,
} as const;

/** Frames a single optimiser step is held for. Deliberately a touch slower than
 *  the product's 90ms so a 24-step run is readable, and faster on the blow-up. */
export const STEP_SECONDS = { teaching: 0.135, breaking: 0.1, rescue: 0.105 };
