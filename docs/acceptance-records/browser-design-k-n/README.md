# Browser acceptance — K–N

Date: 2026-07-29

Browser: the user's real Chrome session, controlled through ChatGPT in Chrome

Reference: `Whiteboard Wireframes (standalone).html` in the same Chrome window

Viewport policy: fixed 1440×900 desktop stage; scale down at 1280×800 and center without upscaling at larger desktop viewports

Actor transport: deterministic `FakeActorSession`; Realtime API calls: **0**

## Wireframe mapping

| Reference state | Product state | Chrome result |
| --- | --- | --- |
| 2a | Recipe drawer open | Main columns `113 / 1042 / 285`; frame `(135,78) 998×742`; drawer `(1155,0) 285×900`; no document overflow |
| 2c | Bench expanded | Scrim `1440×900`; overlay `(76,56) 1288×716`; drawer automatically closes; caption remains `(0,812) 1440×88` |
| 2d | Recording/verdict | Header `1440×90`; board `(0,90) 1208×722`; frame `(22,100) 1164×700`; verdict rail `(1208,90) 232×722`; caption `(0,812) 1440×88` |

The squeezed-bench defect was reproduced during an actual 2a→2d switch. After the fix, the rendered slot was `(35.318,111.382) 563.355×332.038` and the fixed portal was `(35.313,111.375) 563.344×332.031` (all differences below `0.01px`).

## K–N checks

- UK1: restore/loading shell and deterministic degradation UI remain visible.
- UK2: long mixed copy wraps completely. The challenge verdict paragraph has `clientHeight=28`, `scrollHeight=28`, `overflow-y: visible`, and `tabIndex=-1`; there is no inner scrollbar or accidental paragraph Tab stop.
- UK3: numeric bench readouts retain IBM Plex Mono styling.
- UL1–UL3: contrast rules, 3px focus rings, and primary hit targets remain present. Real Tab traversal reached Recipes, recipe-count control, voice, type-instead, composer, expand, preset, eta, run, step, reset, and all challenge options.
- UL4–UL6: committed browser images cover the design states and all desktop sizes; production CSS uses the explicit `data-classroom-layout` fallback and contains no `:has()`.
- M/N: seeded bench plus challenge, recipe→recording transition, expand/collapse, refresh/restore, and deterministic FakeActor paths were exercised in Chrome. Expansion restore cannot reopen the drawer over the collapse control.

## Desktop viewport results

| Browser viewport | Rendered stage | Document overflow |
| --- | --- | --- |
| 1280×800 | `(0,0) 1280×800` | none (`1280×800`) |
| 1440×900 | `(0,0) 1440×900` | none (`1440×900`) |
| 1920×1080 | `(240,90) 1440×900` | none (`1920×1080`) |
| 2560×1440 | `(560,270) 1440×900` | none (`2560×1440`) |

## Evidence

- `design-2a-1440x900.png`, `app-2a-recipe-final-1440x900.png`
- `design-2c-1440x900.png`, `app-2c-expanded-final-1440x900.png`
- `design-2d-1440x900.png`, `app-2d-seeded-final-1440x900.png`
- `app-recording-1280x800.png`, `app-recording-1440x900.png`
- `app-recording-1920x1080.png`, `app-recording-2560x1440.png`
- `app-challenge-no-overflow-1440x900.png`

## Gates

- `npm test`: 26 files, 143 tests passed
- `npx tsc --noEmit`: passed
- `npm run build`: passed
