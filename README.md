# Ms. Smith — Prove Me Wrong

> An AI optimization lab that turns a student's misconception into a targeted experiment—so they can watch their own prediction fail and rebuild the idea from evidence.

Ms. Smith is a browser-based AI teacher for first- and second-year STEM students who can recite gradient descent but cannot yet see why the same learning rate converges on one surface and fails on another. Students predict first, test the idea on a live optimization bench, and leave the lesson with a whiteboard that preserves how their reasoning changed.

## Quickstart

1. Install Node.js 20+ and run `npm ci`.
2. Copy `.env.example` to `.env.local`, then set `OPENAI_API_KEY` for the live AI and voice path.
3. Run `npm run dev` and open [http://localhost:3000/?demo](http://localhost:3000/?demo). For a deterministic local walkthrough without Realtime, use [http://localhost:3000/?demo&test=e2e](http://localhost:3000/?demo&test=e2e) in development.

## Problem

Abstract optimization is usually taught as formulas followed by static plots. Students can memorize \(w_{t+1}=w_t-\eta\nabla L(w_t)\) without developing the intuition to predict what a learning rate will do on a new geometry.

## How it works

The student predicts first, manipulates a real optimization bench, sees the prediction and result together, and then tries again. An append-only whiteboard preserves the causal trail: claim, experiment, result, counterexample, and updated understanding.

Three roles keep the experience coherent. The student meets one teacher; internally Ms. Smith is a Director and an Actor, held to deterministic state by a Stage Manager:

- The Stage Manager owns deterministic state, validates every tool call, and judges challenges with local predicates.
- The Director — Ms. Smith's judgement — reads summarized student behavior, diagnoses only from a reviewed misconception menu, and selects the timing and parameters of the next counterexample.
- The Actor — Ms. Smith's voice — presents the Director's conclusions while the student keeps their eyes on the board; keyboard captions remain available throughout.

## Why AI/ML is core

The simulator itself is deterministic, but the lesson path is not a replay. The Director receives the current beat, board, bench snapshot, semantic interaction summaries, predictions, and conversation tail. It infers whether the student is random-searching, bisecting, or making a specific misconception claim, then changes the next explanation and experiment. Remove the AI and the product loses its behavior-dependent diagnosis, timing, and recovery.

## Pedagogy

The core loop is **Predict → Experiment → Proven Wrong → Rebuild**. Predictions are recorded before counterexamples appear; challenge verdicts never depend on a model. The flagship lesson makes “smaller learning rates are always safe” visibly incomplete by moving the same optimizer into a narrow canyon where stability can coexist with unusably slow progress.

## Using the classroom

- **Voice:** select the microphone control and grant permission. Captions stay on.
- **Keyboard:** use `⌨ type instead` at any time; it shares the same board, bench, and conversation state.
- **Fallback:** if voice or the Director is unavailable, the interface shows an honest notice and preserves the class state so experimentation can continue.
- **Demo mode:** open `/?demo` for the short cold open used in the submission walkthrough.

For deterministic local acceptance without Realtime, development mode also exposes `/?demo&test=e2e`. The final real-voice confirmation is intentionally isolated from fake-Actor tests.

## Scope and limitations

This hackathon prototype ships one reviewed lesson pack, one optimization bench, and a constrained catalog of figures, challenges, presets, and misconceptions. The Director may select and sequence validated material but cannot generate executable UI or bypass Stage Manager validation. Browser persistence is local-only. Real voice requires microphone permission and an OpenAI project key with Realtime access.

The repository includes the Remotion source and timing manifests, but intentionally excludes all local audio, video, and rendered demo assets.

## Evidence

- [Final non-Realtime acceptance record](docs/acceptance-records/step-8/README.md)
- [Three long-form normal-flow walkthroughs](docs/acceptance-records/M-N-walkthrough-2026-07-28.md)

## License

MIT — see [LICENSE](LICENSE).
