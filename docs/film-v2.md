# Demo Film v2 — Remotion Build Notes

> **Scope:** The 2:00 demo film only (`ConceptLabFilmV2`). Nothing here changes the lesson pack, the
> role division, or the whiteboard tool contract. The script it implements is
> [`vedio design/concept-lab-film-v2.md`](../vedio%20design/concept-lab-film-v2.md).

## 1. What the film is

One continuous shot inside a virtual copy of the product. There are no cuts: five acts play out at a
fixed camera position, and the camera moves exactly once, in Act 5, to pull out of the room.

| Act | From | What happens |
|---|---|---|
| 1 | 0:00 | You wake up in a chalk classroom; the teacher dissolves into the orb |
| 2 | 0:14 | The product materialises around the board she was standing at |
| 3 | 0:22 | She catches you up, filling the board card by card |
| 4 | 0:34 | The bench: her canyon, her push, your blow-up, her rescue |
| 5 | 1:22 | Her last line, and the only camera move in the film |
| 6 | 1:32 | The narrator — older Sam — says why, how, and where next |

Acts 3–6 are rebuilt in Remotion rather than screen-recorded (the script lists both options). The
board geometry, card chrome, bench layout and colours are the product's, and the bench runs the
product's own solver, so `outro-how`'s claim that "everything you just watched is the real product"
holds without a capture step in the pipeline.

## 2. Where things live

```
remotion/film-v2/
  ConceptLabFilmV2.tsx   the composition: camera, layer order, all audio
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
  Chrome.tsx             header, rails, live transcript, conversation strip
  TeacherFigure.tsx      the chalk teacher, her lectern, and the dust she becomes
  EyelidWipe.tsx         waking up, from the inside
  CursorLayer.tsx        two cursors, name flags, click ripples
  FeatureChip.tsx        the four silent caption bars that carry the "how"
  ToolBadge.tsx          the real director tool calls, surfaced next to the orb
  Subtitles.tsx          dialogue, in the product's caption slot where there is one
  BoardsField.tsx        one board becomes a thousand, and the wordmark
  Speech.tsx             the orb answers Ada's waveform; the memoji runs an envelope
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

## 4. Commands

```bash
npm run video                    # Remotion Studio; pick ConceptLabFilmV2
npm run film:render              # out/concept-lab-film-v2.mp4
npm run film:still               # a single frame, for checking a shot
npm run voiceover:film-v2        # (re)generate voiceover + rewrite the manifest's timings
npm run voiceover:film-v2:muffle # the muffled take of Ada's first call
```

Render with `--concurrency=3 --timeout=120000`. Two things about long renders are worth knowing,
because both cost a full pass to find:

- The orb reads Ada's real waveform through `useWindowedAudioData`, so every page decodes audio as
  well as fonts. `remotion/fonts.ts` now carries a retry budget on its `delayRender` — without one,
  a single stalled font fetch three thousand frames in takes the whole movie with it.
- The film uses `Audio` from `remotion`, not from `@remotion/media`. The latter decodes through a
  shared-tab broadcast channel that throws `Invalid message` partway into a concurrent render. The
  props used here are identical on both, so this is a one-line import if that is ever fixed.

## 5. Why the bench numbers are what they are

Ada makes one hard physical claim: *"Past point-two, the steepest direction just can't hold on."*
The stability edge is `η = 2 / λmax`, so `λmax` has to be 10 for that to be true — which is the same
curvature the lesson pack's `knife-edge` and `barely-unstable` presets use.

| Beat | Call | State | Result |
|---|---|---|---|
| `canyon-setup` | `bench_set_state` | λ=[10, 0.5], rot 28, start [0, 5.5], η unchanged at 0.14 | four reversals, then a 24-step crawl that ends well short of the floor |
| `eta-drag` | `bench_set_state` | η → 0.165 | the run closes about 30% nearer the floor |
| `break-try` | your drag | η → 0.18 → 0.22 | past the edge; off plot by step five |
| `rescue-fix` | `bench_preset` | `momentum-rescue`, verbatim | settles by step ~28 |

`λ₂ = 0.5` is the schema floor, chosen so the along-valley crawl is slow enough to read as
"painfully slow". Because Ada changes the terrain with one `bench_set_state` rather than a preset,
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
  the composition's `sound` prop to `true`.
- **The optional Chinese beats** (`zh-ask` / `zh-answer`) are not staged. They belong in Act 4 after
  `rescue-fix`; adding them means two beats in the manifest and one cue block in `cues.ts`.
