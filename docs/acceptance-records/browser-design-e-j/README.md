# Browser design acceptance — E–J

Date: 2026-07-29  
Base commit: `2fe2f9310b61c0558707e6d4323db5eb6a383ab5`

This record was captured from the real app in ChatGPT-controlled Chrome. No
Playwright was used. The classroom ran with the deterministic Fake Actor and
`Realtime off`; the harness reported `Fake Actor network calls: 0`.

## Design truth

The source of truth is `Whiteboard Wireframes (standalone).html`, captured in
the same Chrome session at 1440×900:

- `design-2a-1440x900.png`
- `design-2c-1440x900.png`
- `design-2d-1440x900.png`

## Actual app evidence

- `app-collapsed-longest-preset-1440x900.png` — collapsed bench with the
  longest preset label. The recipe-mode portal and bench are both
  461×267.719px; header, main, and footer have no scroll overflow, and the
  preset/expand controls have a 9px gap.
- `app-expanded-run-step-sparkline-1440x900.png` — actual expand, step, run,
  and reset interactions; expanded portal is 1288×716px and the loss sparkline,
  eta/beta controls, and action buttons remain visible.
- `app-highlight-before-refresh-1440x900.png` and
  `app-highlight-after-refresh-1440x900.png` — actual **Highlight active**,
  browser refresh, and restored state. Both show the same challenge rectangle
  (35.318, 111.382, 563.355, 467.805), orange 2px outline with 2px offset, and
  the same glow/depth shadow.
- `app-fake-voice-1440x900.png` — actual **Fake voice transcript** state with
  live timer, waveform, microphone/type controls, and teacher caption. Caption
  client/scroll size is 1380×48, so it is not clipped.
- `app-populated-recipe-drawer-1440x900.png` — deterministic sequence
  **Seed fixed path → wrong prediction → η 1.1 pure verdict → real summarizer
  sequence → confirm safe claim → apply directed canyon → auto-judge canyon**.
  Result: two boards, one recipe, populated misconception/counterexample/
  rationale sections.
- `app-challenge-verdict-progress-1440x900.png` — visible challenge attempt
  state, weighted A/B/C progress, verdict rail history, and saved snapshot
  stats.

## Fixed desktop stage

The following are real Chrome screenshots after desktop device metrics were
applied. The app stage has no page scroll overflow:

| Screenshot | Chrome viewport | Stage result |
| --- | ---: | --- |
| `app-stage-1280x800.png` | 1280×800 | 1280×800, scale 0.888889 |
| `app-stage-1440x900.png` | 1440×900 | 1440×900, scale 1 |
| `app-stage-1920x1080.png` | 1920×1080 | 1440×900 centered at 240,90 |
| `app-stage-2560x1440.png` | 2560×1440 | 1440×900 centered at 560,270 |

## Browser audit

- Chrome console warnings/errors: 0
- Chrome resource entries inspected: 16
- Realtime/OpenAI/`rt-secret` resource matches: 0
- Fake Actor network calls: 0

