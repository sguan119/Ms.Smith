# Fixed 16:10 classroom stage — 2026-07-28

Final verification used ChatGPT in Chrome with visible DOM controls, screenshots,
and read-only DOM geometry inspection. The deterministic FakeActor harness
reported `Realtime network calls: 0` at every viewport.

The classroom keeps one 1440×900 logical desktop layout. At 1280×800 it is
uniformly scaled to the viewport; larger viewports retain the 1440×900 stage and
center it with surrounding whitespace. The board canvas is fitted against its
real 615px desktop height and 874px horizontal content extent (including the
wood-frame offset), so the right column and bottom row are not clipped.

| Viewport | Stage rect | Frame right/bottom | Furthest tested placement right/bottom | Result |
|---|---|---|---|---|
| 1280×800 | 0,0 · 1280×800 | 1040.000 / 728.889 | 1040.000 / 639.422 | PASS |
| 1440×900 | 0,0 · 1440×900 | 1170 / 820 | 1170 / 719.350 | PASS |
| 1920×1080 | 240,90 · 1440×900 | 1410 / 910 | 1410 / 809.350 | PASS |
| 2560×1272 | 560,186 · 1440×900 | 1730 / 1006 | 1730 / 905.350 | PASS |

The tested board contained the real `quadratic-optimizer` bench and `gd-update`
formula placement. At every size, the canvas and both placements remained
within `frame + 1px`. The 1920 and 2560 runs also prove the stage never enlarges
beyond 1440×900 and remains centered.

Evidence:

- `geometry-measurements.json` — complete DOM rectangles and zero-Realtime
  counters.
- `01-1280x800.png`
- `02-1440x900.png`
- `03-1920x1080.png`
- `04-2560x1272.png`
