# UI Test Suite Checklist

> **Document definition:** This file is the UI / visual-layer test checklist, derived from the design document `Whiteboard Designs.html` at the repository root (options 2a–2d, baseline 1440×900, one shared visual language · real content from the ml-optimization lesson pack).
> Division of labor with [`e2e-acceptance.md`](./e2e-acceptance.md): the e2e suite verifies **behavior**; this checklist verifies **appearance**.
> UI-adjacent assertions already covered by the e2e suite are not repeated here, only cross-referenced: A2 (loading feedback), C1 (three-part challenge card existence), C3/C4/D3 (layout stability via `getBoundingClientRect`), E1–E5 (visible whiteboard behavior), E6 (KaTeX degradation), G1/G4 (degradation notice existence), I4 (three-state screenshots filed).

## 0. Execution-Method Conventions

| Method | Meaning |
|---|---|
| **auto-style** | Playwright assertions on DOM structure and computed styles (token-level checks: colors, fonts, borders, positioning). |
| **visual-diff** | Playwright screenshots compared against baseline images (threshold ≤ 0.1%), baselines stored in `tests/ui-baselines/`. |
| **manual** | Human inspection against the design document; conclusions and screenshots filed under `docs/acceptance-records/`. |

Conventions:

- Baseline viewport **1440×900**, devicePixelRatio 1, Chromium. Other browsers and viewports are in group L.
- Color assertions allow ±1/255 per-channel tolerance; font assertions use `document.fonts.check()` plus computed `font-family`.
- The four design options (2a/2b/2c/2d) are different arrangements of one visual language. Once the implementation settles on an arrangement, **arrangement-specific** cases (groups C, J) run only against the chosen arrangement; **language-level** cases (groups A, D, E, F, H) run unconditionally.
- Priority: failing a **P0** fails visual acceptance; a **P1** failure requires a written exemption; **P2** failures are recorded only.
- **Channel convention (fake Actor)**: every case in this checklist (including the M/N walkthroughs) runs with a fake Actor — the Actor uses a text-channel stub and **no Realtime connection is ever established** (same as the e2e auto-mock Actor convention); the Director may be the real text model or a scripted stub. The real Realtime API is used only in the group O confirmation round, and only after everything else passes. Checkpoints marked 🎙 depend on real voice: skipped in fake rounds, completed in group O.

---

## A. Design Tokens (Global Visual Language)

| ID | P | Method | Case |
|---|---|---|---|
| UA1 | P0 | auto-style | Global color tokens spot-checked against the design doc: paper background `#efece6`, side/bottom rail `#e7e3db`, board surface `#2b3832`, wood frame `#7d5c37`, ink `#1b1917`, accent orange `#c25a1f`, structural blue `#2f5d8a`, confirm green `#1f7a63`, quiz purple `#6a4fa3`, navy `#1d3243`, caramel `#c99a6e`. Each color asserted on at least one carrying component. |
| UA2 | P0 | auto-style | The font trio is applied by role: board content (key points, quiz stems, takeaways, formulas) in `IBM Plex Serif`; metadata labels, readouts, buttons in `IBM Plex Mono`; UI body and transcripts in `IBM Plex Sans`. All three families pass `document.fonts.check()` (weights 400/500/600). |
| UA3 | P1 | auto-style | With font requests intercepted (offline): text renders readably in fallback fonts, with no invisible text (FOIT) longer than 3s. |
| UA4 | P0 | auto-style | Uniform on-board white card style: white background, 10px radius, board-level shadow (on the order of `0 10px 22px rgba(0,0,0,.42)`), 1px semi-transparent ink border. |
| UA5 | P1 | auto-style | Uniform metadata label style: `IBM Plex Mono` 600 10px, letter-spacing ≈ .09em, all caps (e.g. `KEY POINT · KP-KAPPA`, `BENCH · QUADRATIC-OPTIMIZER`), color keyed to card type (see group D). |

## B. Chalkboard and Overall Layout

| ID | P | Method | Case |
|---|---|---|---|
| UB1 | P0 | visual-diff | Chalkboard texture complete: wood frame (≈ 9px top/left/right, ≈ 16px bottom, `#7d5c37`), dark-green surface with lighting radial gradients, inner shadow; matches baseline. |
| UB2 | P0 | auto-style | The board is a two-column grid (1fr 1fr, gap ≈ 18px); elements fill left column then right (behavior in e2e E1; here assert column structure and gap). |
| UB3 | P0 | auto-style | Header: lesson title (Sans 600 ≈ 16–17px) + mono subtitle (`ARC X · …`); at 1440×900 no horizontal scrollbar and no element overflows the viewport. |
| UB4 | P0 | auto-style | Design-doc annotations must **not** appear in the product: the dashed note boxes ("left column whitespace · later elements never backfill", "next element doesn't fit → auto board break R5.1", "expanded to stage") are design annotations only; the corresponding product areas must be blank or real placeholders without these texts. |

## C. Board Thumbnail Navigation (per chosen arrangement: 2a left rail or 2b bottom rail)

| ID | P | Method | Case |
|---|---|---|---|
| UC1 | P0 | auto-style | Active board thumbnail: 2px orange border `#c25a1f` + orange shadow + "Board N" / "active" mono orange label; exactly one active state at any time. |
| UC2 | P1 | auto-style | Historical board thumbnails are de-emphasized (opacity ≈ .75–.8) and clickable for revisiting (behavior in e2e E2). |
| UC3 | P2 | auto-style | New-board placeholder is a dashed box (`↓` or `+`) in low-opacity ink. |
| UC4 | P2 | visual-diff | Thumbnail interiors sketch element layout in grayscale blocks consistent with that board's real column structure (left/right proportions recognizable). |

## D. On-Board Card Types

| ID | P | Method | Case |
|---|---|---|---|
| UD1 | P0 | auto-style | FIGURE card: label blue `#2f5d8a`; in-figure annotations in small mono gray `#8b857c`. |
| UD2 | P0 | auto-style | KEY POINT card: label green `#1f7a63`, content Serif ≈ 17px/1.5. |
| UD3 | P0 | auto-style | QUIZ card: label purple `#6a4fa3`; three mutually distinct option states — unselected (outlined radio + gray text), selected/correct (green border `#1f7a63` + light green fill + ✓ filled radio), status badge ("awaiting answer" gray pill / "answered" gray text). |
| UD4 | P0 | auto-style | TAKEAWAY card: navy background `#1d3243` with white text, caramel label `#c99a6e`, content Serif 18–19px. |
| UD5 | P0 | auto-style | Formula card: Serif 24–27px centered, subscripts rendered smaller (KaTeX happy path), mono gray annotation line below; KaTeX failure fallback appearance per e2e E6. |
| UD6 | P0 | auto-style | BENCH card: blue label + preset pill (light orange background `#fdf1e7`, dark orange text `#a04a1a`, content is a real presetId such as `tiny-but-slow`). |
| UD7 | P0 | visual-diff | The challenge card's three **visual** zones are distinguishable: prediction options / task description / reserved verdict area (placeholder style before the verdict); after the verdict only the reserved area's content changes (existence and size invariance per e2e C1/C3). |

## E. Highlight State

| ID | P | Method | Case |
|---|---|---|---|
| UE1 | P0 | auto-style | Highlighted element: orange `outline 2px` + 2px offset + ≈ 6px orange glow (box-shadow), with an orange "highlighting" badge (mono 9px, white text) breaking the card's top-left edge. |
| UE2 | P0 | auto-style | At most one highlight ring on the board at a time (replacement behavior in e2e E4; here assert ≤ 1 DOM node carrying highlight styling). |

## F. Bench Controls and Readouts

| ID | P | Method | Case |
|---|---|---|---|
| UF1 | P0 | auto-style | η slider: thin track (low-opacity ink) + orange filled segment + circular thumb (white with orange border); a `2/λmax` stability threshold tick exists (thin orange vertical line). |
| UF2 | P0 | auto-style | Action buttons: `▶ run` solid green with white text; `step` / `reset` / `⤢` outlined with gray text; all in mono. |
| UF3 | P0 | auto-style | Readout area in mono; dangerous values shown in orange (negative multipliers like `r₁ −0.68`, "diverging", η above threshold), normal values in ink. |
| UF4 | P1 | visual-diff | Trajectory SVG style: off-white background `#faf8f4`, pale blue contour ellipses, blue trajectory polyline + step dots, orange current-position dot (white stroke), dashed eigendirections, mono gray parameter caption (`λ₁=12.0 · λ₂=0.6 · rot 28°`). |
| UF5 | P2 | auto-style | Loss sparkline: small off-white panel + orange polyline + `loss (log)` mono note. |
| UF6 | P1 | auto-style | When the expanded state includes a β slider: η fill blue, β fill orange, both side by side in the overlay footer; parameter pills (`λ 12 / 0.6`, `rot 28°`) are white outlined. |

## G. Expanded State (Stage Overlay, 2c)

| ID | P | Method | Case |
|---|---|---|---|
| UG1 | P0 | auto-style | Scrim is semi-transparent ink (≈ `rgba(27,25,23,.42)`) covering the whole board; the background board is desaturated/faded (filter saturate + opacity). |
| UG2 | P0 | auto-style | Overlay: white, 14px radius, large shadow, centered in the viewport with room left below for the caption bar; header contains the BENCH label, preset pill, `ESC to collapse` hint, and `⤡ collapse` button. |
| UG3 | P0 | auto-style | Original slot placeholder: 2px orange dashed border + very light orange fill, without design-doc annotation text (see UB4). |
| UG4 | P0 | auto-style | Caption/input bar floats **above** the scrim (z-order: caption bar > overlay > scrim > board); during expansion the student still sees the teacher caption and the input entry point. |
| UG5 | P1 | visual-diff | Full-screen expanded state matches baseline (no-remount behavior asserted in e2e E3). |

## H. Voice and Captions

| ID | P | Method | Case |
|---|---|---|---|
| UH1 | P0 | auto-style | Voice status pill: light orange fill + orange border, solid orange dot with glow (breathing dot), mono timer text (e.g. `voice live · 12:04`). |
| UH2 | P0 | auto-style | Student transcript bar: orange circular mic button, orange waveform bars, "student · transcript" mono label + Sans ≈ 17px transcript text, and an outlined `⌨ type instead` button always visible. |
| UH3 | P0 | auto-style | Teacher caption: blue "teacher" chip with white text + Sans 18–19px text; in the 2d recording arrangement, a navy large-caption bar (≥ 24px white text). |
| UH4 | P1 | manual | Waveform bars move in real time while speaking and settle when silent; the voice pill timer ticks. File the recording. |
| UH5 | P1 | auto-style | On the text-only degradation path (e2e G1): the voice pill is replaced by the honest degradation notice style; the keyboard input entry is visually unchanged. |

## I. Drawer and Verdict Rail

| ID | P | Method | Case |
|---|---|---|---|
| UI1 | P0 | auto-style | Recipe drawer's three sections: "diagnosed misconception" (the quoted original claim + small mono id such as `m-small-always-safe`), "counterexample" (presetId + gray parameter delta), "selection rationale"; section headings in orange mono 9.5px with thin separators between sections. |
| UI2 | P0 | auto-style | Challenge card: mono challenge id, Sans task description, attempt dots (used = solid orange, unused = outlined) + "N attempts left" in gray. |
| UI3 | P1 | auto-style | Verdict rail (2d): the newest overturned item is a dark green card (`PROVEN WRONG` caramel label, white text), earlier items are white cards with gray labels, pending items are dashed-border cards (orange "pending" label); every item carries a mono note of source preset and board number. |
| UI4 | P2 | auto-style | Sidebar stat rows: "elements on board / misconceptions overturned (or student predictions) / snapshot", gray labels with ink values, mono. |
| UI5 | P1 | visual-diff | Drawer open and closed states each match baseline (the board-elements-don't-move behavior is asserted in e2e D3). |

## J. Beat Progress (per chosen arrangement: 2b chips or 2d progress bars)

| ID | P | Method | Case |
|---|---|---|---|
| UJ1 | P1 | auto-style | Three beat states are mutually distinct: done (green `A ✓`), in progress (solid blue with white text / orange partially filled bar + orange "in progress" label), not started (dashed outline gray / gray bar). |
| UJ2 | P2 | auto-style | In the progress-bar arrangement, beat widths are weighted and the in-progress beat shows a partial fill. |

## K. Global States and Copy

| ID | P | Method | Case |
|---|---|---|---|
| UK1 | P0 | visual-diff | Empty / loading / error-degradation card screenshots each match baseline (existence and behavior per e2e A1/A2/G4; filing per I4). |
| UK2 | P0 | auto-style | Mixed Chinese/English copy never overflows: the longest strings (key-point sentences, verdict descriptions, long teacher questions) wrap inside their cards (`text-wrap: pretty` or equivalent), with no truncation ellipsis and no overflow past card bounds. |
| UK3 | P1 | auto-style | Numbers and units are uniformly mono: η values, λ, loss, step counts, and timecodes use `IBM Plex Mono` everywhere. |

## L. Accessibility, Viewports, and Regression Baselines

| ID | P | Method | Case |
|---|---|---|---|
| UL1 | P1 | auto-style | Contrast spot checks ≥ 4.5:1: ink body text on white cards, white text on navy cards, dark orange text on paper (`#a04a1a`/`#c25a1f` where used at body-text size), white text on dark green cards. |
| UL2 | P1 | auto-style | Keyboard reachability: Tab reaches the type-instead button, quiz options, bench buttons and sliders in order, with a visible focus state (a cleared default outline with no replacement style is a failure). |
| UL3 | P2 | manual | Primary click targets (run/step/reset, option rows, collapse, type-instead) visually ≥ 24×24px hit area. |
| UL4 | P0 | visual-diff | The baseline screenshot set is complete and committed: default board, highlight state, expanded state, drawer open, verdict rail, empty state, loading state, degradation notice — at least 8 images. |
| UL5 | P1 | visual-diff | 1280×800 viewport: no horizontal scrolling, the two-column board holds, and the caption bar does not cover the board's bottom row of elements. |
| UL6 | P2 | manual | Browser spot check: WebKit and Firefox each pass the default board + expanded state with no obvious font/shadow/filter collapse. |

## M. Full Demo-Path Walkthrough (Pre-Demo Inspection)

> One person walking the sequence start to finish counts as one "walkthrough". Each step's checkpoints are split into **UI** (does it look right) and **Logic** (are behavior, state, and data right) — **a step passes only when both columns pass**; any failed P0 checkpoint means the demo is not ready — fix and restart from M1.
> Walkthroughs run with the fake Actor by default (channel convention in section 0); checkpoints marked 🎙 are skipped in fake rounds and deferred to the group O confirmation round.
> Behavioral basis: [`demo-opening.md`](./demo-opening.md), the SPEC §8.2 fixed acceptance path, and e2e groups B/F/G/H. Run the walkthrough at least once within 24 hours before the demo and file the screen recording under `docs/acceptance-records/`.

| ID | P | Action | UI checks | Logic checks |
|---|---|---|---|---|
| M1 | P0 | **Environment precheck**: start in a clean environment (cleared localStorage), `OPENAI_API_KEY` in place. | Empty-state guidance styled correctly and pointing to the learning-rate lesson pack (UK1); no layout glitches on first paint. | `/v1/responses` and `/v1/realtime/client_secrets` both return 200 (e2e I1); no uncaught console errors; localStorage confirmed empty. |
| M2 | P0 | **Demo opening**: open `/?demo`. | BENCH card style and preset pill correct (UD6); chalkboard wood-frame texture intact (UB1); 🎙 voice pill lights up and ticks (UH1) — in fake rounds check instead that the text-channel notice is in place (UH5). | The Actor's first sentence is **verbatim** the scripted line (e2e H1); `board_add` + `bench_preset` are issued as the Director's first-round tool calls and validated/executed by the Stage Manager (verifiable in dev logs); spot-check that a board command sent over the Actor channel is rejected as a no-op (e2e H3). |
| M3 | P0 | **Free play on round-bowl**: drag the η slider, hit run/step/reset. | Trajectory SVG style and live updates (UF4); threshold tick in place (UF1); button states correct (UF2); 🎙 natural teacher voice feedback, no long silences (skipped in fake rounds). | After η changes, r₁/r₂ and the stability judgment recompute and stay consistent with declared state; reset zeroes the step count and clears the trajectory; student manipulation enters the Director's input summary as semantic events, not a raw pointer stream (dev logs). |
| M4 | P0 | **Challenge on board + prediction**: wait for / trigger the challenge card, click a **wrong** prediction option. | Three zones distinguishable, verdict area in placeholder state (UD7); the chosen option shows its selected state. | Class state records the option's `misconceptionId`; **no** `/api/director` request is sent during this (e2e C2). |
| M5 | P0 | **η=1.1 overturns the prediction**: apply η=1.1. | Danger readouts turn orange (UF3); prediction and experimental result visible on the same card. | The bench actually oscillates/diverges (r₁ out of bounds); "prediction overturned by result" is written to class state (e2e B2); all other elements keep their coordinates (NV1 spot check). |
| M6 | P1 | **Random dragging + bisection**: drag η randomly, then close in by bisection. | The Director's subsequent board elements render normally. | Dev logs show reversal/interval semantic events, not a raw pointer stream (e2e B3); the Director's dialogue references the correct strategy cue. |
| M7 | P0 | **Typed assertion**: use `⌨ type instead` to enter "small learning rates are always safe". | Keyboard entry visible and usable (UH2); typed text echoed verbatim. | After the Director confirms, the assertion is written to class state as a prediction with a timestamp (evidence for M8's ordering assertion, e2e B4). |
| M8 | P0 | **Canyon counterexample**: wait for the Director to issue the canyon preset. | Preset pill updates; the new recipe record shows all three sections styled correctly (UI1). | The canyon `bench_preset` timestamp is **later than** the M7 prediction record, with no earlier canyon record (e2e B5); recipe fields are legal (misconceptionId ∈ menu, preset ∈ counter/patch) and consistent with the bench's declared state (e2e D1/D5); the board only appends, no reflow. |
| M9 | P0 | **Automatic verdict**: pass/fail the challenge task. | Verdict area shows one of the pass/fail states; verdict on the same card as the prediction, card size unchanged (e2e C3). | The verdict completes via the predicate with **zero** Director calls (e2e B6); the verdict agrees with the bench readouts (predicate satisfied ↔ pass). |
| M10 | P1 | **Highlight and expand spot check**: have the Director highlight an element, then expand the bench to the stage. | Highlight ring and badge (UE1); scrim and overlay z-order (UG1–UG4). | The running animation does not reset on expand (ball position continuous), the component is not remounted, collapse returns it to its slot; expanding a second element auto-collapses the first (e2e E3). |
| M11 | P1 | **Board break and revisit**: keep adding elements until a board break, revisit an old board. | Thumbnails grow with exactly one active (UC1). | New elements land at the top of the new board's left column (R5); appending during a revisit still lands on the newest board (e2e E2); old element coordinates never change. |
| M12 | P0 | **"Start from the beginning" branch** (separate round or reopen `/?demo`): after the opening, say "start from the beginning". | Normal class opening UI, no leftover demo-specific elements. | The demo shortcut stops; after the verbatim reply the class starts from the lesson pack's first beat; zero hackathon mentions afterwards (e2e H2). |
| M13 | P0 | **Degradation drill**: fake round — simulate `/api/director` 5xx; 🎙 group O round (mandatory once on demo day) — intercept `/api/rt-secret` to simulate Realtime failure. | Honest fallback card styled correctly; 🎙 degradation notice styled correctly (UH5). | Fake round: the class keeps operating the bench, no crash, no blank screen (e2e G4). 🎙 O round: after switching to the text channel, the **same** board/bench/conversation state is reused (e2e G1). |
| M14 | P0 | **Refresh restore**: refresh with multiple boards and at least one recipe record. | The restored view matches the pre-refresh view (screenshot comparison acceptable). | Boards, active board index, recipes, and the declared bench state restore exactly (e2e F1); appending and command execution behave as before the refresh (e2e F2). |
| M15 | P0 | **Wrap-up**: finish the walkthrough and file it. | Snapshot stat row reads "saved" (UI4). | No uncaught console errors or unhandled rejections across the whole run; recording plus per-step screenshots filed. |

### Common-Fault Quick Triage

| Symptom | Check first |
|---|---|
| Actor's first sentence isn't the scripted line | Is `?demo` in the URL; has the pre-cached first round expired (demo-opening §2) |
| Whiteboard stays blank | Did the loading indicator ever appear (e2e A2); console errors from lesson-pack loading; stale localStorage → clear and re-enter |
| No voice / pill never lights | Browser mic permission; `/api/rt-secret` response; silently degraded to text already (there should be a notice, UH5) |
| Canyon preset appears too early | Beat gating logic; compare dev-log timestamps (the e2e B5 assertion method) |
| No new record in the recipe drawer | Was the command rejected as a no-op by the Stage Manager (error log); is the presetId in the lesson pack (e2e D2) |
| State lost after refresh | Was the snapshot written (stat row, UI4); were the localStorage keys cleared |
| Verdict never renders / stuck in placeholder | Is the predicate satisfied (bench readouts vs. challenge condition); the verdict must not depend on the Director — if it's waiting on a model response, that's a wiring bug (e2e B6) |

## N. Fully Normal Class-Flow Walkthrough (Free Path)

> The essential difference from group M: the demo has a fixed script; a normal class does **not** — student behavior is random, so no step sequence can be written in advance. This group is therefore not a step table but "**stations × invariants**": the walker takes the class freely, like a real student, on any path, but (1) the N0 global invariants must hold throughout, and (2) across one or more walkthroughs, every station N1–N12 must be visited at least once **in aggregate**.
> At least **3 independent walkthroughs** (different people, or deliberately different station orders, different misconception claims, different η manipulation sequences), each ≥ 20 minutes. All with the fake Actor (channel convention in section 0).

### N0. Global Invariants (must hold throughout; record the scene immediately on any breach)

| ID | P | Invariant |
|---|---|---|
| NV1 | P0 | Append-only: the position and size of every element never change after it lands on the board (at each station, spot-check `getBoundingClientRect` of 2–3 older elements). |
| NV2 | P0 | Exactly one active board; no matter which historical board is being revisited, new elements land only on the newest board. |
| NV3 | P0 | The whiteboard never enters a corrupt state: illegal/unauthorized commands are no-ops with logs; no visual glitches, ghosts, or holes. |
| NV4 | P0 | Recipe records are produced only by successfully executed directed counterexamples, and their count matches the actual number of counterexamples; random student fiddling produces none. |
| NV5 | P0 | At most one highlight ring on the board. |
| NV6 | P0 | Verdicts never pass through a model: any challenge verdict completes even with no Director response. |
| NV7 | P0 | No uncaught console errors or unhandled rejections at any point. |
| NV8 | P0 | Refreshing at any moment restores and the class continues (per walkthrough, refresh randomly ≥ 2 times, one of them right after a major action — e.g. just after a verdict or a board break). |
| NV9 | P0 | The `⌨ type instead` entry is visible and usable at all times. |
| NV10 | P1 | Every newly boarded element conforms to the group A/D visual language (fonts, label colors, card styles); no unstyled stragglers. |

### Stations (any order; every station visited at least once across walkthroughs; a station passes only when both the UI and Logic columns pass)

| ID | P | Station | UI checks | Logic checks |
|---|---|---|---|---|
| N1 | P0 | **Normal entry**: enter from the empty state without `?demo`. | Empty/loading states styled correctly (UK1), loading feedback appears then disappears (e2e A2); no demo-specific elements in the opening UI. | Normal opening — learning objectives introduced, class starts from the lesson pack's first beat; no demo script line, no mention of the hackathon. |
| N2 | P0 | **Interrupt at will**: interrupt once mid-explanation and once mid-bench-run (one on-topic question, one off-topic). | At the moment of interruption no board element disappears, moves, or flickers. | Conversation context is continuous (the response references what was interrupted); the class returns to its rhythm; off-topic questions are steered back with no board side effects. |
| N3 | P0 | **Abuse the bench**: scrub η wildly, spam run/step/reset, change parameters in rapid succession. | UI never freezes; no NaN/raw negative leaks in the display; danger readouts turn orange correctly (UF3). | Readouts stay consistent with declared state throughout (last declared params = displayed = running behavior); fiddling produces no recipe records (NV4); rapid clicking causes no race errors. |
| N4 | P0 | **Quiz answering**: one wrong answer + one correct answer (different quizzes or a retry). | The three option states are mutually distinct (UD3); the status badge updates after answering. | The answer is written to class state; the wrong option's `misconceptionId` is recorded; a wrong answer never freezes the class and triggers no extra model call. |
| N5 | P0 | **Full challenge lifecycle**: prediction → experiment → verdict; **also walk the failure path once** (exhaust the attempts). | Three-part card zones (UD7); attempt dots fill one by one (UI2); pass/fail verdict states styled correctly. | Prediction recorded in class state; the verdict passes through no model and the card never resizes (e2e C1–C4); the verdict agrees with the predicate/readouts; after attempts are exhausted, no further submissions are accepted. |
| N6 | P0 | **Misconception → directed counterexample**: naturally type a claim from the lesson pack's misconception menu. | Preset pill updates; the new recipe record shows all three sections styled correctly (UI1). | The diagnosed `misconceptionId` ∈ the lesson pack menu; the preset ∈ that misconception's counter or a Director patch; the record is consistent with the bench's declared state (e2e D1/D5). |
| N7 | P1 | **Long class, many boards**: keep going until at least 2 board breaks, revisit old boards. | Thumbnails grow with exactly one active (UC1). | Breaks arise only from the two R5 triggers; appending during a revisit is unaffected (e2e E2); old element coordinates never change (NV1). |
| N8 | P1 | **Expand/collapse + highlight lifecycle**: one round of each, including a Director highlight while expanded. | Group UG styles; highlight ring and badge (UE1). | Expand does not remount, animation is continuous, collapse returns to the slot (e2e E3); a highlight pointing at a historical board is discarded with a log entry (e2e E4). |
| N9 | P1 | **Student silence**: stay idle for 2–3 minutes, no speech, no interaction. | UI stays stable — no repeated spam, no fake-loading lockup. | No request storm (network panel confirms no retry loop); the fake Actor behaves per script; on resuming, the class continues normally. |
| N10 | P1 | **Adversarial input**: paste an extremely long mixed Chinese/English paragraph, special characters/emoji/formula source into the typed answer. | No card overflow (UK2); rendering stays intact. | Text is recorded and forwarded as plain text (never executed as commands/markup); no crash; the record remains readable verbatim. |
| N11 | P1 | 🎙 **Channel switch**: switch from voice to keyboard mid-class and back (skipped in fake rounds; executed in group O). | Input entry switch states correct; the two entries never fight for focus. | Board, bench, and conversation context show no reset and no fork (e2e G3). |
| N12 | P1 | **15-minute random walk**: mix all the above in any order for 15 minutes (may be combined with e2e I3). | Snapshot stat row reads "saved" at the end (UI4); no cumulative visual corruption. | NV1–NV10 hold throughout; no uncaught errors/unhandled rejections; no obvious memory-leak signs (DevTools spot check). |

### Filing per Walkthrough

- Full screen recording + at least 1 screenshot per station;
- Invariant-breach records: scene screenshot + console export + reproduction-path description (which station, what had been done before);
- A station-order table per walkthrough (evidence that different permutations were covered).

## O. Realtime Confirmation Round (Run Last)

> **Gate: connect the real Realtime API only after groups A–N all pass.** This round adds no new cases; it completes the 🎙 checkpoints skipped in fake rounds and merges with the e2e auto-live/manual voice cases (B7, G1, G2, H1, H2, I3) into one concentrated round.

| ID | P | Content |
|---|---|---|
| O1 | P0 | Precondition: e2e I1 passes (`/v1/responses` and `/v1/realtime/client_secrets` both 200) before enabling real voice. |
| O2 | P0 | Re-walk group M with real voice: complete the 🎙 checkpoints of M2/M3 (voice pill ticking, natural teacher voice feedback, and during Director thinking the Actor fills with no new facts — e2e B7). |
| O3 | P0 | Complete the 🎙 half of M13: intercept `/api/rt-secret` and confirm text switch + honest notice + state continuity (e2e G1); additionally run the whole main path keyboard-only in a no-mic-permission environment (e2e G2). |
| O4 | P1 | Run one group N walkthrough with real voice, necessarily passing through N2 (voice interruption) and N11 (channel switch). |
| O5 | P0 | Record and file the entire voice round; on any P0 breach, return to fake rounds, fix, and re-run group O. |

---

## Pass Criteria

1. All **P0** cases pass (auto-style and visual-diff in CI; manual cases filed).
2. **P1** failures require a written exemption rationale and impact assessment in the acceptance records.
3. Any update to a visual-diff baseline must be accompanied by a "design change note"; silently re-recording baselines to make tests pass is forbidden.
4. Arrangement-specific cases (groups C/J) must have execution records completed within one week of the implementation settling on an arrangement.
5. The M/N walkthroughs always run with the fake Actor; group M must be walked in full and filed within 24 hours before the demo — any failed P0 checkpoint (UI **or** Logic column) means the demo is not ready; fix and restart from M1.
6. Group N: at least 3 independent walkthroughs, all stations covered in aggregate, zero P0 breaches of the global invariants (NV1–NV9).
7. **Group O (real Realtime) runs only after items 1–6 are all satisfied**; UI acceptance as a whole passes only when group O passes.
