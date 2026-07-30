# Step 7 — Polish and Fake-Actor Rehearsal Record

Date: 2026-07-27 (America/Toronto)

## Scope and channel

- Browser: the user's Chrome, controlled through ChatGPT in Chrome. Playwright was not used.
- Actor: `FakeActorSession` in `?test=e2e` mode.
- Realtime: **zero calls** in every round. The harness displayed `Realtime network calls: 0`; no `/v1/realtime/calls`, microphone, WebRTC, or real audio session was used.
- The previously completed key-permission check was not repeated.
- `docs/ui-test-checklist.md` was treated as input and was not changed.

## Viewport checks

| Viewport | Result | Evidence |
|---|---|---|
| 1920×1080 | Pass | `01-desktop-1080-empty.png`; readable header, full board, rail and caption/input area; no console errors. |
| 390×844 | Fail → fixed → pass | Initial Chrome inspection found desktop `::before`/`::after` evidence rails rendered in mobile flow and the board frame collapsed. The scoped CSS fix hides those rails below 820px and preserves the board's 864:600 aspect ratio. `02-phone-390-fixed.png` shows the full scaled board, thumbnail strip and footer in flow. |

The deterministic harness overlays content in screenshots by design and is available only in development `?test=e2e` mode; it is not product UI.

## Rehearsal matrix

| Round | Strategy | Required causal chain | Dialogue / challenge evidence | Result |
|---|---|---|---|---|
| 1 | Bisection semantic summary | wrong prediction → η=1.1 fail → semantic strategy → safe-claim prediction → canyon → pure auto-verdict | Caption ends with the Director conclusion; canyon challenge and recipe count `1` are visible. | Pass |
| 2 | Bisection semantic summary | Same fixed chain, rerun from reset | Reached condition-number beat, canyon challenge, recipe count `1`, pure fail verdict. | Pass |
| 3 | η yanked from `0.05` straight to `1.2` | wrong prediction → η=1.1 fail → yank branch → safe-claim prediction → canyon → pure auto-verdict | Yank has `0` reversals and produces `ch-incident-repro` / `beat-transfer-incident` with the verbatim conclusion “A single upward yank tests catastrophic instability; bisection instead maps the boundary.” Bisection produces a different semantic summary and does not add that challenge. | Pass |

Screenshots: `03-fixed-round-1.png`, `04-fixed-round-2.png`, `05-eta-yank-branch.png`, and `06-eta-yank-final.png`.

## Timing and fidelity

- B5 ordering passed in the existing deterministic Stage Manager acceptance test: the directed-canyon recipe and its `bench_preset` execution timestamp are later than the confirmed “Small learning rates are always safe” prediction, with no earlier canyon preset.
- Both fixed browser rounds visibly showed prediction before recipe count changed from `0` to `1`.
- Director conclusions are copied byte-for-byte into the Actor/caption path; the browser showed the exact fixed and yank conclusions.
- The local thinking filler remains “The Director is checking the experiment; your teacher will continue shortly.” It introduces no new fact. Because the deterministic Director resolves immediately, its duration is too short to make a meaningful recorded naturalness judgment.

## Automated verification

- `npm test`: all suites green, including Step 7 strategy and phone regression coverage.
- `npx tsc --noEmit`: green.
- `npm run build`: green.

## Manual / deferred gates

- No actual screen-recording rough-cut video was created by this automation run; the filed Chrome screenshots are still-frame evidence only.
- Real voice timing, waveform/timer behavior, spoken filler naturalness, and a full Realtime recording remain intentionally deferred. The user explicitly excluded real Realtime from intermediate testing.
- Full UI checklist items that require eight committed visual-diff baselines, Firefox/WebKit, or human hit-target review were not claimed by this Step 7 record. The six images here are acceptance evidence, not silent replacement visual-diff baselines.
