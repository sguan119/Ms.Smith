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
| UL6 | RECORDED ONLY (P2; manual pass not established) | A signed Firefox 153.0 runtime was obtained from Mozilla and launched against the fake-Actor URL, but the Windows GUI controller could not capture a reliable page state, so the Firefox result is **INCONCLUSIVE**. No WebKit runtime is available, so the WebKit result is **NOT RUN**. The exact attempts and deterministic compatibility audit are recorded below. Per the checklist's priority rule, a P2 failure is recorded only; this closes the recordkeeping requirement without claiming a cross-browser pass. |

## Browser availability discovery for UL6

Initial read-only discovery on this Windows host returned:

- `C:\Program Files\Mozilla Firefox\firefox.exe`: absent
- `C:\Program Files (x86)\Mozilla Firefox\firefox.exe`: absent
- `firefox` command: absent
- `C:\Program Files\Safari\Safari.exe`: absent
- `C:\Program Files (x86)\Safari\Safari.exe`: absent
- `C:\Program Files\WebKit\bin\MiniBrowser.exe`: absent
- `C:\Program Files (x86)\WebKit\bin\MiniBrowser.exe`: absent
- `webkit`, `MiniBrowser`, `safari`, `epiphany`, and `wpewebkit` commands: absent
- Playwright/WebKit runtime packages in `node_modules`: absent (and Playwright was prohibited for this acceptance round).

Additional runtime paths were exhausted as follows:

- `firefox-esr`, `cog`, and `podman` commands: absent.
- Windows uninstall and App Paths registry queries returned no Firefox, Safari,
  WebKit, Epiphany, WPE, or GNOME Web installation.
- `wsl.exe --status` and `wsl.exe --list --verbose` both returned
  `Wsl/EnumerateDistros/Service/E_ACCESSDENIED`; no WSL WebKitGTK runtime could
  be established.
- Docker CLI 29.1.3 is present, but `docker version` returned no server and
  could not connect to `//./pipe/docker_engine`; no container runtime was
  available.
- No official current WebKit GUI runtime was available on this Windows host.
  Playwright/WebKit was neither installed nor permitted and was not used.

## Firefox acquisition and attempted manual run

To avoid a system installation, the official Mozilla full installer was
downloaded from:

```text
https://download.mozilla.org/?product=firefox-latest-ssl&os=win64&lang=en-US
```

The downloaded file was kept outside the repository at
`C:\tmp\codex-ul6-firefox-setup.exe`:

```text
size:       89,707,096 bytes
SHA-256:    B409FF5AF3419214F11F928E67B1F44C1AD0F8A46F7DB7E697CAEDEFA02A6D2A
signature:  Valid
signer:     Mozilla Corporation, Firefox Engineering Operations
```

Mozilla's documented extraction-only option was used:

```text
codex-ul6-firefox-setup.exe /ExtractDir=C:\tmp\codex-ul6-firefox
```

No browser installation, default-browser registration, extension install, or
system-setting change was performed. The extracted
`C:\tmp\codex-ul6-firefox\core\firefox.exe` reports Firefox `153.0`, and its
Authenticode signature is also valid and signed by Mozilla Corporation.

Firefox was launched with an isolated temporary profile and opened only:

```text
http://127.0.0.1:3000/classroom?test=e2e
```

The local page returned HTTP 200 before launch, and the Windows application
inventory returned the resulting Mozilla Firefox window. The page-state
capture then failed to complete through the Windows GUI controller and was
aborted after 295.2 seconds. No trustworthy screenshot, accessibility tree,
expanded-state interaction, or console capture was produced. Therefore:

- Firefox default board: **INCONCLUSIVE — not claimed as PASS**
- Firefox expanded state: **NOT RUN**
- WebKit default board and expanded state: **NOT RUN — runtime unavailable**
- Playwright: **not used**
- Actor channel selected: `test=e2e` fake Actor
- Real Realtime API calls initiated by this UL6 attempt: **0**

## Deterministic compatibility audit

`tests/ui/states-accessibility-k-l.test.ts` provides a reproducible source
contract for the compatibility-sensitive parts of this UI. It rejects
`:has()`, CSS subgrid, `color-mix()`, view transitions, `text-box`, and
`-webkit-line-clamp`; it requires natural wrapping via
`overflow-wrap:anywhere` plus `text-wrap:pretty`, and verifies that the
expanded-state desaturation has an explicit `filter:saturate(0.25)` contract.
This audit reduces compatibility risk but is not substituted for a manual
Firefox/WebKit rendering result.

## UL6 disposition

The checklist explicitly says that P2 failures are recorded only. UL6 is
therefore closed as **P2 record-only** with the two non-pass outcomes above;
it is not labeled as a browser spot-check pass and creates no P0/P1 acceptance
blocker. A future host with controllable Firefox and a real WebKit GUI should
repeat the default-board and expanded-state inspection and replace this record
with actual screenshots, browser versions, and console results.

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
  20 files passed
  119/119 tests passed

npx tsc --noEmit
  passed (run after the production build completed)

npm run build
  passed (optimized production build completed)
```
