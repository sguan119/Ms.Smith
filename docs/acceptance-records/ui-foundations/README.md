# UI Foundations Acceptance — Groups A–D

Date: 2026-07-27 (America/Toronto)

## Scope and method

- Governing specification: [`docs/ui-test-checklist.md`](../../ui-test-checklist.md), groups A–D only.
- Design reference: root `Whiteboard Designs.html`, options 2a–2d. The product uses the left thumbnail-rail arrangement while retaining the shared visual language.
- Browser: the user's Chrome at a 1440×900 CSS viewport, controlled through ChatGPT in Chrome. Playwright was not used.
- Actor: `FakeActorSession` through `/classroom?test=e2e`.
- Realtime: **zero calls**. Every final browser image displays `Realtime network calls: 0`; no microphone, WebRTC, `/v1/realtime/calls`, or endpoint permission check was used.
- Browser inspection used bounded DOM-CUA interactions and screenshots. Two raw CDP style/font reads proved unreliable and were abandoned; their results are not used as acceptance evidence. Token-level contracts were instead covered by deterministic Vitest source assertions, and the browser harness independently ran the required `document.fonts.load()` / `document.fonts.check()` matrix.

## Item matrix

| ID | Result | Evidence |
|---|---|---|
| UA1 | Pass | Deterministic palette-token carrier assertions; final Chrome images show paper, rail, board, wood, ink, orange, blue, green, purple, navy, and caramel carriers. |
| UA2 | Pass | Browser harness visibly reports `Font trio: 9/9` after checking Serif/Mono/Sans at 400/500/600; card-role CSS assertions pass. |
| UA3 | Pass | All seven local `@font-face` declarations use `font-display: swap`; the first and final screenshots show readable fallback/final text with no invisible state. |
| UA4 | Pass | Card contract asserts white surface, 10px radius, 1px ink border, and `0 10px 22px` board shadow; visible in all seeded screenshots. |
| UA5 | Pass | Metadata contract asserts Mono 600/10px/.09em/all caps; element IDs are rendered in key-point, takeaway, formula, figure, and bench labels with type colors. |
| UB1 | Pass | Bounded visual judgment: dark-green radial texture, wood frame, bottom ledge, and inset shadow match the shared design language in `02-fixed-seeded-1440x900.png`. |
| UB2 | Pass | Layout constants assert two 423px columns + 18px gap = unchanged 864px board; the seeded screenshot shows left-then-right placement. |
| UB3 | Pass | Header typography/overflow contracts pass; 1440×900 screenshots show no horizontal scrollbar or viewport overflow. |
| UB4 | Pass | Product-source negative assertions and Chrome screenshots contain none of the design-only annotation copy. |
| UC1 | Pass | DOM showed one and only one `Active board`; active thumbnail has orange 2px border, orange shadow, and orange mono labels. |
| UC2 | Pass | DOM exposed every historical board as a clickable button; history uses opacity .78 and is visibly de-emphasized in `03-multiboard-thumbnails-1440x900.png`. |
| UC3 | Pass | Dashed low-opacity `+` new-board placeholder is visible in final seeded and multi-board images. |
| UC4 | Pass | Thumbnail interiors are rendered from each board's real placements. `03-multiboard-thumbnails-1440x900.png` visibly differentiates 3-, 4-, and 1-element board structures. |
| UD1 | Pass | Figure labels use structural blue; in-figure copy uses local IBM Plex Mono and gray `#8b857c`; visible in the multi-board figure image. |
| UD2 | Pass | Key-point labels use confirm green; key-point content uses Serif 17px/1.5 contract. |
| UD3 | Pass | Chrome shows outlined unselected radios, green selected border/fill, filled ✓ radio, and `awaiting answer` / `answered` states in `02` and `05`. |
| UD4 | Pass | Takeaway contract asserts navy surface, white copy, caramel label, and 19px Serif content. |
| UD5 | Pass | Chrome shows centered large KaTeX formulas with smaller subscripts and gray mono note in `04-card-types-1440x900.png`; raw-LaTeX fallback retains readable Serif styling. |
| UD6 | Pass | Chrome shows blue `BENCH · QUADRATIC-OPTIMIZER` and the real `knife-edge` presetId in a light-orange pill in `02-fixed-seeded-1440x900.png`. |
| UD7 | Pass | Prediction, experiment, and fixed-height verdict zones are visually distinct in `02`, `04`, and `05`; the deterministic contract preserves the 76px reserved verdict row. |

All assigned UA1–UA5, UB1–UB4, UC1–UC4, and UD1–UD7 items pass. There is no residual human-only or Realtime-dependent item in groups A–D.

## Evidence files

- `01-seeded-1440x900.png` — initial audit, before A–D fixes; retained to document the evidence-backed delta.
- `02-fixed-seeded-1440x900.png` — fixed bench, challenge, board, active thumbnail, new-board placeholder, and zero-Realtime harness.
- `03-multiboard-thumbnails-1440x900.png` — historical/active thumbnails and placement-derived miniature layouts.
- `04-card-types-1440x900.png` — formula and three-zone challenge cards.
- `05-selected-quiz-1440x900.png` — selected green option, ✓ radio, and answered badge.
- `06-fonts-zero-realtime-1440x900.png` — browser result `Font trio: 9/9` and `Realtime network calls: 0`.

## Automated verification

- `npm test -- tests/ui/foundations-a-d.test.ts`: 13/13 passed.
- `npm test`: 17 files, 94/94 tests passed.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed; eight pages generated.
