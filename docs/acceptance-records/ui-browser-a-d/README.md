# UI foundations A–D — real Chrome acceptance

Date: 2026-07-28

This record was captured from the running Next.js application in the user's
Chrome browser. No Playwright APIs were used. The standalone HTML design was
also opened in Chrome at the same 1440 × 900 CSS viewport.

## Result

- PASS — the desktop stage is exactly 1280 × 800 at that viewport.
- PASS — the desktop stage is exactly 1440 × 900 at 1440 × 900.
- PASS — wider viewports keep a centered 1440 × 900 stage:
  1920 × 1080 gives `(240, 90, 1440, 900)` and 2560 × 1272 gives
  `(560, 186, 1440, 900)`.
- PASS — formula, figure, key-point, takeaway, bench, and challenge/quiz cards
  were rendered in Chrome. Key-point/takeaway used the real `/dev/board`
  scripted replay and all captured card `clientWidth/clientHeight` values
  matched their scroll dimensions.
- PASS — selecting the κ=50 quiz option showed the green selected state and ✓;
  Check changed the status from `awaiting answer` to `answered`.
- PASS — challenge prediction, experiment, and verdict zones no longer overlap.
  At 1440 × 900 their two vertical gaps were 14.23 px.
- PASS — switching Board 3 → Board 1 leaves the bench portal aligned with its
  slot (`Δx=-0.01`, `Δy=-0.01`) instead of stranded off-screen.
- PASS — the test harness reported `Fake Actor network calls: 0`; no Realtime
  API call was used for these UI checks.

The development-only E2E harness was used to construct board state, then hidden
temporarily in the browser DOM before product screenshots so it could not cover
or distort the application. The floating ChatGPT/Chrome extension controls and
Next.js development badge are browser/development overlays, not product UI.

## Files

- `01-board2-quiz-answered-1440x900.png`
- `02-board3-formula-figure-1440x900.png`
- `03-board1-bench-challenge-1440x900.png`
- `04-card-types-keypoint-takeaway-1440x900.png`
- `05-app-1280x800.png`
- `06-app-1440x900.png`
- `07-app-1920x1080.png`
- `08-app-2560x1272.png`
- `09-design-2a-1440x900.png`
- `10-design-2c-1440x900.png`
- `geometry.json`

