# Demo Film v2 — Remotion Build Notes

> **Scope:** The 1:53 demo film only (`MsSmithFilmV2`). Nothing here changes the lesson pack, the
> role division, or the whiteboard tool contract. The script it implements is
> [`vedio design/ms-smith-film-v2.md`](../vedio%20design/ms-smith-film-v2.md).

## 1. What the film is

One continuous shot inside a virtual copy of the product. There are no cuts: five acts play out at a
fixed camera position, and the camera moves exactly once, in Act 5, to pull out of the room.

| Act | From | What happens |
|---|---|---|
| 1 | 0:00 | You wake up in a chalk classroom; the teacher dissolves into the orb |
| 2 | 0:09 | The product materialises around the board she was standing at |
| 3 | 0:15 | She catches you up, filling the board card by card |
| 4 | 0:27 | The bench: her canyon, her push, your blow-up, her rescue |
| 5 | 1:15 | Her last line, and the only camera move in the film |
| 6 | 1:25 | The narrator — older Sam — says why, how, and where next |

The first six seconds are the one place the film is not a camera pointed at a room. It opens on a
black frame with a single snore, which dies into Ms. Smith's "…Sam? … Sam."; his lids part on the tail of
the second call into two overlapping ellipses of out-of-focus classroom, blink twice, and widen past
the edge of the frame just before she says "Morning." `EyelidWipe.tsx` is a black rect masked by
those two ellipses, and `focusBlurAt` blurs everything under it until the last lid lifts. Two things
here are deliberate and easy to undo by accident:

- **One snore, and the lids move while she is still talking.** Every version where the breaths, the
  calls and the eyes each waited their turn played as a list of events rather than a room someone is
  being woken up in. The overlaps are the pacing.
- **The apertures overlap each other.** The camera puts the teacher's head almost exactly at the
  centre of the frame, so a black bridge between the two eyes would hide her.

The teacher herself is a *person standing in front of the board*, not a chalk drawing on it, and she
is drawn in the same flat illustrated language as your self-view in the conversation strip — same
skin, same dot eyes, same soft brows, `Memoji.tsx` and `TeacherFigure.tsx` are plainly the same hand.
Three decisions there are load-bearing:

- **She is a bust, and she runs off the bottom of the frame.** A full figure at this distance has to
  solve legs, feet and weight, and gets three pixels of face to do it with. Sizing matters as much
  as the crop: anything small enough to end inside the board's wooden surround reads as *mounted in*
  the blackboard. The surround has to pass behind her. Her chest darkens toward the bottom (light
  falloff, clipped to her own shape) rather than fading out, because fading her made the bottom of
  the board look like the edge she stops at.
- **She casts a soft shadow onto the slate.** That one shape is what puts her in front of the board
  rather than on it — nothing chalked on a blackboard has ever thrown a shadow onto it.
- **She blinks, breathes, and her mouth moves when she is the one talking** (`scriptedLevel(t,
  "teacher")`, the same envelope the memoji runs). None of it is more than two pixels; all of it is
  the difference between a person and a sticker.

She has no draw-on: she is simply there from frame zero. When she dissolves, every mote keeps the
colour of the part of her it came from — hair stays hair, skin stays skin — until the orb starts
pulling and turns them violet.

Acts 3–6 are rebuilt in Remotion rather than screen-recorded (the script lists both options). The
board geometry, card chrome, bench layout and colours are the product's, and the bench runs the
product's own solver, so `outro-how`'s claim that "everything you just watched is the real product"
holds without a capture step in the pipeline.

## 2. Where things live

```
remotion/film-v2/
  MsSmithFilmV2.tsx      the composition: camera, layer order, all audio
  narration.ts           parses remotion/film-v2-narration.json (the script + measured timings)
  cues.ts                THE STAGING SCHEDULE — every mark, in seconds, read top to bottom
  camera.ts              the one camera move
  timing.ts              ramp / window / impulse helpers, all in seconds
  theme.ts               plate geometry and palette, mirroring the classroom's CSS
  bench.ts               bench state and trajectories over time, from lib/sim/quadratic
  bench-layout.ts        where the bench is at time t (shared by the board and the cursors)
  BenchPanel.tsx         the bench, and BENCH_ANCHORS: where its controls are
  LossSurface.tsx        an SVG port of the bench's canvas renderer
  Board.tsx              chalk sketch → cards → bench → eraser
  board-content.ts       which lesson cards are on the board, and where
  ChalkOutro.tsx         Act 6's board: the figure, the lines, the architecture sketch
  Chrome.tsx             header, thumbnail rail, verdict rail, conversation
                         strip — including the live caption, which is where the
                         dialogue is written once the app is up
  TeacherFigure.tsx      the teacher standing in the room, and the dust she becomes
  EyelidWipe.tsx         waking up, from the inside: two eye-shaped holes in a black frame
  CursorLayer.tsx        two cursors, name flags, click ripples
  FeatureChip.tsx        the four silent caption bars that carry the "how"
  ToolBadge.tsx          the real director tool calls, surfaced next to the orb
  Subtitles.tsx          dialogue, in the product's caption slot where there is one
  BoardsField.tsx        one board becomes a thousand, and the wordmark
  Speech.tsx             the orb answers Ms. Smith's waveform; the memoji runs an envelope
  Memoji.tsx             your self-view
  chalk.tsx              chalk strokes and handwriting
  sound.ts               the ambience / SFX / score cue sheet (files pending)
```

Every component is a pure function of one number: the current time in seconds. No component holds
state and no act is a `<Sequence>` that resets, which is why any frame can be rendered on its own
and why the Studio can be scrubbed backwards.

## 3. Re-timing

Timing has one source of truth: `remotion/film-v2-narration.json`. Each beat carries a
`startSeconds` (where the mixed master puts it) and a measured `durationSeconds` (written back by
`npm run voiceover:film-v2`).

`cues.ts` expresses every staging mark relative to a beat id — `beatStart("canyon-setup") + 0.8`,
never `39.7` — so re-recording the narration re-times the room with it. Two things follow:

- After regenerating voiceover, nothing in the film needs editing. Cues move with the beats.
- If a line gets much shorter, a cue anchored late in that line can drift past it. Check the beats
  whose `durationSeconds` changed by more than about a second.

The composition's length also comes from the manifest (`durationSeconds`), so the film cannot end
before the audio does.

`beat.speed` is the per-beat TTS rate. It does reach the model, but **regenerating a beat re-rolls
the performance**, and that swamps the rate: asking for 1.12 on `bench-expand` once came back 62%
*longer*, because the model took its "conspiratorial pause" direction differently that take. So to
make an approved take faster without losing it, stretch the existing mp3 instead of re-recording:

```bash
ffmpeg -i beat.mp3 -filter:a atempo=1.12 -codec:a libmp3lame -b:a 192k out.mp3
```

`atempo` preserves pitch, so the line keeps its reading and simply plays faster. Re-measure and
re-mix afterwards — `startSeconds` is hand-authored and never moves, so always check that no beat's
new end passes the next beat's start.

Two beats are pinned and should not be re-recorded or stretched casually. `wake-call` carries the
1.05s of leading silence the snore is timed against and the 1.25s crossfade point in `sound.ts`,
both of which are internal to that one mp3. The three `outro-*` beats already run at tuned speeds so
the last line lands by 1:51.

The film runs 1:53, not the 2:00 it was first cut to. The opening used to hold a finished chalk
drawing for four seconds before the morph and then hold the formed orb for another four; the room
also finished assembling a full two and a half seconds before Sam said anything. Those three waits
came out — `morph` now lands half a second after she stops teasing him, the morph itself runs 2.25s
instead of 3.4s, and `recap-q` sits half a second after the memoji pops — and everything from
`recap-q` onward moved uniformly 6.8s earlier to close the hole rather than relocate it. Every gap
after `recap-a` is unchanged to the frame; if you re-time the opening again, keep it that way.

## 4. Commands

```bash
npm run video                    # Remotion Studio; pick MsSmithFilmV2
npm run film:render              # out/ms-smith-film-v2.mp4
npm run film:still               # a single frame, for checking a shot
npm run voiceover:film-v2        # (re)generate voiceover + rewrite the manifest's timings
npm run voiceover:film-v2:muffle # the muffled take of Ms. Smith's first call
npm run sfx:film-v2:snore        # re-cut the snore the film opens on (needs the source recording)
```

Render with `--concurrency=3 --timeout=120000`. Two things about long renders are worth knowing,
because both cost a full pass to find:

- The orb reads Ms. Smith's real waveform through `useWindowedAudioData`, so every page decodes audio as
  well as fonts. `remotion/fonts.ts` now carries a retry budget on its `delayRender` — without one,
  a single stalled font fetch three thousand frames in takes the whole movie with it.
- The film uses `Audio` from `remotion`, not from `@remotion/media`. The latter decodes through a
  shared-tab broadcast channel that throws `Invalid message` partway into a concurrent render. The
  props used here are identical on both, so this is a one-line import if that is ever fixed.

## 5. Why the bench numbers are what they are

Ms. Smith makes one hard physical claim: *"Past point-two, the steepest direction just can't hold on."*
The stability edge is `η = 2 / λmax`, so `λmax` has to be 10 for that to be true — which is the same
curvature the lesson pack's `knife-edge` and `barely-unstable` presets use.

| Beat | Call | State | Result |
|---|---|---|---|
| `canyon-setup` | `bench_set_state` | λ=[10, 0.5], rot 28, start [0, 5.5], η unchanged at 0.14 | four reversals, then a 24-step crawl that ends well short of the floor |
| `eta-drag` | `bench_set_state` | η → 0.165 | the run closes about 30% nearer the floor |
| `break-try` | your drag | η → 0.18 → 0.22 | past the edge; off plot by step five |
| `rescue-fix` | `bench_preset` | `momentum-rescue`, verbatim | settles by step ~28 |

`λ₂ = 0.5` is the schema floor, chosen so the along-valley crawl is slow enough to read as
"painfully slow". Because Ms. Smith changes the terrain with one `bench_set_state` rather than a preset,
η genuinely never moves for it, which is what lets her say "same step size". Every number on the
readout is computed by `lib/sim/quadratic.ts` at render time — there are no hardcoded trajectories.

## 6. Open items

- **The STEM attrition figure is a placeholder.** `≈50%` with the footnote "* figure pending
  verification". It is a composition prop (`figure`), editable in the Studio's props panel, so
  replacing it is a one-field change. NCES 2014-001 is the commonly cited source (48% of
  undergraduate STEM entrants eventually leave STEM), but the script's "in their first years"
  framing needs its wording checked against whatever source is finally used.
- **Ambience, effects and score are not cut yet.** `sound.ts` already has the full cue sheet with
  timings; drop the mp3s into `public/video/film-v2-sfx/` under the filenames listed there and set
  the composition's `sound` prop to `true`. The one exception is the opening snore, which is part of
  the shot rather than ambience: it is cut by `npm run sfx:film-v2:snore` and plays with the
  dialogue, ungated. That one is sampled from a local screen recording and has no licence on record —
  see the note at the top of the script before the film goes anywhere public. Until the rest lands there is dead air from the second "Sam." to "Morning." —
  about 2.8 seconds over the blinks, which the classroom ambience cue is already timed to cover.
- **The optional Chinese beats** (`zh-ask` / `zh-answer`) are not staged. They belong in Act 4 after
  `rescue-fix`; adding them means two beats in the manifest and one cue block in `cues.ts`.
