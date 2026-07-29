# Bench layout acceptance record

Design source: `Whiteboard Wireframes (standalone).html`, sections 2a and 2c.

Chrome E2E used the rendered application at `/classroom?test=e2e` with the
FakeActor harness. No Playwright test runner and no Realtime API were used.

## Exact geometry

At 1440 × 900, the collapsed application and design both measured:

| Region | Width | Height |
| --- | ---: | ---: |
| Bench card | 461 px | 267.71875 px |
| Header content | 431 px | 17 px |
| Main content | 431 px | 170.71875 px |
| Plot | 301 px | 170.71875 px |
| Readout | 118 px | 170.71875 px |
| Footer | 431 px | 26 px |

At 1440 × 900, the expanded application measured the design's 2c geometry:

| Region | Position / size |
| --- | --- |
| Portal | x 76, y 56, 1288 × 716 px |
| Header | 1288 × 61 px |
| Main body | 1288 × 600 px |
| Plot region | 981 × 600 px |
| Readout rail | 307 × 600 px |
| Footer | 1288 × 55 px |

The 1280 × 800 collapsed and expanded states had no clipping or overlap.
At 1920 × 1080 the 1440 × 900 stage was centered at x 240, y 90; at
2560 × 1272 it was centered at x 560, y 186.

## Interaction evidence

- Selected `tiny-but-slow`, `same-eta-canyon`, and `momentum-overshoot`
  through the real preset selector.
- Adjusted η from 0.020 to 0.038 with keyboard input.
- Collapsed run changed loss from 146.61 at step 0 to 44.30 at step 1;
  reset restored 146.61 at step 0.
- Expanded run changed loss from 146.61 at step 0 to 197.18 at step 1;
  reset restored 146.61 at step 0.
- Adjusted β and restored it to 0.960 through the actual slider.
- Opened and closed the recipe drawer, and verified the verdict rail.
- Expanded and collapsed the Bench through the actual controls.
- Formula `gd-update` and the Bench were both on board 0.
- FakeActor network calls: 0. Realtime network calls: 0.

## Screenshots

- `design-1440x900-2a.png`
- `app-1440x900-2a-collapsed-tiny.png`
- `design-1440x900-2c.png`
- `app-1440x900-2c-expanded-momentum.png`
- `1440x900-collapsed-tiny-recipe-open.png`
- `1280x800-collapsed-tiny.png`
- `1280x800-expanded-momentum.png`
- `1920x1080-letterboxed-collapsed.png`
- `2560x1272-letterboxed-collapsed.png`
