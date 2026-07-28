# UI interaction acceptance — groups E–J

- Date: 2026-07-28 (America/Toronto)
- Route: `http://localhost:3000/classroom?test=e2e`
- Browser: the user's Chrome, controlled through ChatGPT in Chrome
- Viewport: 1440 × 900 CSS pixels
- Actor transport: `FakeActorSession`
- Realtime usage: **0** — the deterministic harness displayed
  `Realtime network calls: 0` throughout every recorded scene. No Realtime
  endpoint, ephemeral secret, microphone, WebRTC session, or API-key check was
  invoked.
- Console result: 0 errors at the end of the walkthrough.

## Result matrix

| ID | Result | Evidence |
| --- | --- | --- |
| UE1 | PASS | Single orange outline/glow and `highlighting` badge in `01-highlight-single-element.png`; automated style contract. |
| UE2 | PASS | One store-owned highlight rendered on the active board; automated replacement/single-node contract. |
| UF1 | PASS | η fill, bordered thumb, and `2/λmax` threshold tick in `02-expanded-overlay.png`; automated style contract. |
| UF2 | PASS | Green `run` plus neutral outlined `step`, `reset`, and expand controls in screenshots and automated contract. |
| UF3 | PASS | Mono readout with dangerous negative multiplier/η values in orange in `01-highlight-single-element.png`. |
| UF4 | PASS | Off-white canvas, pale-blue contours, blue trajectory/eigendirections, orange ball, and parameter caption in `01-highlight-single-element.png`. |
| UF5 | PASS | Off-white `loss (log)` panel with CSS-drawn orange sparkline; automated source/style contract. |
| UF6 | PASS | Expanded footer exposes blue η, orange β, advanced controls, and outlined parameter pills in `02-expanded-overlay.png`. |
| UG1 | PASS | 42% ink scrim and faded/desaturated board in `02-expanded-overlay.png`. |
| UG2 | PASS | Fully in-frame white 14px overlay with BENCH label, preset pill, ESC hint, and collapse control in `02-expanded-overlay.png`. |
| UG3 | PASS | Original slot remains as an orange dashed/light-orange placeholder in `02-expanded-overlay.png`. |
| UG4 | PASS | Caption/transcript/input remain above the board scrim in `02-expanded-overlay.png`. |
| UG5 | PASS | Expanded-state visual baseline recorded in `02-expanded-overlay.png`; the existing same-tree implementation preserves component state. |
| UH1 | PASS | Fake voice pill and visibly advancing timer in `03-voice-and-verdict-rail.png`. |
| UH2 | PASS | Orange mic/waveform, student transcript label, transcript text, and `type instead` control in `03-voice-and-verdict-rail.png`. |
| UH3 | PASS | Blue teacher chip and caption treatment in `03-voice-and-verdict-rail.png`. |
| UH4 | DEFERRED | Real speaking/waveform behavior is the deliberately deferred final Realtime-only check. The fake timer tick is covered here without paid Realtime usage. |
| UH5 | PASS | Honest text-only pill replaces voice status while keyboard entry stays unchanged in `04-text-fallback.png`. |
| UI1 | PASS | Opaque recipe drawer contains diagnosed misconception, counterexample, and selection rationale sections in `05-recipe-drawer.png`. |
| UI2 | PASS | Challenge id, task, used/unused attempt dots, and attempts-left copy in the recorded classroom scenes. |
| UI3 | PASS | Proven-wrong, prior, and dashed pending verdict treatments in `03-voice-and-verdict-rail.png`. |
| UI4 | PASS | Mono board/prediction/snapshot stats in `03-voice-and-verdict-rail.png`. |
| UI5 | PASS | Closed state in `03-voice-and-verdict-rail.png`; opaque overlay drawer state in `05-recipe-drawer.png`. The board grid remains in place behind the overlay. |
| UJ1 | PASS | Done, in-progress, and not-started beat states are visually distinct in `03-voice-and-verdict-rail.png`. |
| UJ2 | PASS | Weighted beat widths and orange partial fill are visible in `03-voice-and-verdict-rail.png`. |

## Recorded scenes

1. `01-highlight-single-element.png` — collapsed bench/challenge layout,
   trajectory/readouts, and the single active highlight.
2. `02-expanded-overlay.png` — expanded bench, scrim, reserved slot, overlay
   header/footer, and caption/input z-order.
3. `03-voice-and-verdict-rail.png` — fake voice timer/transcript, teacher
   caption, verdict cards/stats, and weighted beat progress.
4. `04-text-fallback.png` — voice-to-text degradation with the keyboard path
   preserved.
5. `05-recipe-drawer.png` — opaque three-section recipe drawer over an
   unchanged board layout.

## Automated gates

```text
npm test
  Test Files  18 passed (18)
  Tests       102 passed (102)

npx tsc --noEmit
  PASS

npm run build
  PASS (Next.js production build; 8/8 static pages generated)
```

The browser walkthrough used bounded DOM-CUA interactions and screenshots only;
it did not use Playwright.
