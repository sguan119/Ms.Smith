# UI states and accessibility acceptance — groups K–L

Date: 2026-07-28 (America/Toronto)

## Scope and method

- Governing checklist: `docs/ui-test-checklist.md`, UK1–UK3 and UL1–UL6 only.
- Formal browser: the user's Chrome, controlled through ChatGPT in Chrome.
- Playwright: not used.
- Actor: `FakeActorSession` on `/classroom?test=e2e`.
- Realtime: **zero calls**. The classroom evidence panel visibly reported `Realtime network calls: 0`; no secret request, microphone, WebRTC, API-key check, or Realtime endpoint/session was used.
- Visual viewport: 1440×900 except the explicit 1280×800 regression.
- The baseline integrity test reads the committed JPEG dimensions and SHA-256 values from `baseline-manifest.json`; a changed pixel payload therefore requires an explicit manifest update and design-change note.

## Result matrix

| ID | Result | Evidence |
| --- | --- | --- |
| UK1 | PASS | Chrome images `01`, `02`, and `08` record empty, loading, and visible Director-degradation cards. The loading state is deliberately perceivable for 650ms; the degradation card is no longer positioned above the viewport. |
| UK2 | PASS | Long student/teacher/card/verdict copy uses `overflow-wrap:anywhere` plus `text-wrap:pretty`; bounded regions scroll instead of ellipsizing or line-clamping. Chrome images `04`, `06`, `07`, and `08` show mixed Chinese/English/formula copy contained within its cards. |
| UK3 | PASS | Bench values/units inherit IBM Plex Mono from the bench root; voice timecodes, recipe metadata, challenge ids/attempt counts, sidebar stats, and formula annotations have explicit Mono roles. The focused source contract covers η, λ, loss, steps, and timecode carriers. |
| UL1 | PASS | Deterministic contrast calculations pass: ink/white 17.51:1; white/navy 13.20:1; `#a04a1a`/paper 5.57:1; white/dark-green 13.49:1. Small orange-on-paper copy was changed from `#c25a1f` to `#a04a1a`; bright orange remains a decorative border/fill token. |
| UL2 | PASS | Chrome DOM-CUA exposed the quiz rows, type-instead/input, bench selectors/sliders/buttons, and drawer control as native keyboard-focusable elements in document order. Board, bench, and classroom controls now have a 3px visible `:focus-visible` outline; the composer no longer clears its outline without replacement. |
| UL3 | PASS | Primary target contracts are explicit: option rows and bench actions ≥30px, expand/collapse ≥28px square, type-instead/composer/drawer controls ≥32px. |
| UL4 | PASS | Nine committed images cover the required eight scenes plus 1280×800. SHA-256 and PNG-dimension verification prevents silent re-recording. |
| UL5 | PASS | `09-default-board-1280x800.jpg` shows no horizontal viewport scrolling, the two-column chalkboard divider intact, and the caption rail below (not over) the board content. Static viewport/layout contracts back the image. |
| UL6 | ENVIRONMENT BLOCKED (P2 manual) | Firefox and WebKit manual GUI spot checks cannot run because neither runtime is installed. Exact discovery is recorded below. A deterministic compatibility audit rejects fragile browser-specific layout features and requires natural-wrap fallbacks, but it is not mislabeled as a manual cross-browser pass. |

## Browser availability discovery for UL6

Read-only discovery on this Windows host returned:

- `C:\Program Files\Mozilla Firefox\firefox.exe`: absent
- `C:\Program Files (x86)\Mozilla Firefox\firefox.exe`: absent
- `firefox` command: absent
- `C:\Program Files\Safari\Safari.exe`: absent
- `C:\Program Files (x86)\Safari\Safari.exe`: absent
- `C:\Program Files\WebKit\bin\MiniBrowser.exe`: absent
- `C:\Program Files (x86)\WebKit\bin\MiniBrowser.exe`: absent
- `webkit`, `MiniBrowser`, `safari`, `epiphany`, and `wpewebkit` commands: absent
- Playwright/WebKit runtime packages in `node_modules`: absent (and Playwright was prohibited for this acceptance round).

Therefore a separate specialist with access to installed Firefox and a WebKit-capable GUI runtime is still required to close UL6's manual P2 browser spot check.

The Chrome acceptance used bounded DOM-CUA snapshots and screenshots. Two CDP
style/layout reads failed to return through the connector and were abandoned;
no CDP result is used as acceptance evidence.

## Baseline files

1. `01-empty-state-1440x900.jpg`
2. `02-loading-state-1440x900.jpg`
3. `03-default-board-1440x900.jpg`
4. `04-highlight-state-1440x900.jpg`
5. `05-expanded-state-1440x900.jpg`
6. `06-verdict-rail-1440x900.jpg`
7. `07-recipe-drawer-1440x900.jpg`
8. `08-degradation-notice-1440x900.jpg`
9. `09-default-board-1280x800.jpg`

## Design-change note

This is the first complete K–L baseline set. It records deliberate corrections rather than silently replacing a previously complete set: loading remains visible long enough to capture; error/degradation cards are on-screen; mixed copy wraps or scrolls without truncation; small orange text uses the contrast-safe dark orange; focus rings and target minimums are explicit.

## Automated gates

```text
npm test -- tests/ui/states-accessibility-k-l.test.ts
  9/9 passed

npm test
  19 files passed
  111/111 tests passed

npx tsc --noEmit
  passed

npm run build
  passed (optimized production build completed)
```
