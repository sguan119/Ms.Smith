# Devpost copy — Concept Lab / Prove Me Wrong

## Tagline

Gradient descent has never had a lab session — now it does.

## Short description

Concept Lab is an AI-directed browser lab that turns a student's prediction into a targeted optimization experiment, lets evidence prove the prediction wrong, and adapts the next teaching move to the student's actual strategy.

## Inspiration

Students often memorize gradient descent while missing the physical intuition behind stability, curvature, and condition number. A static graph can show one answer, but it cannot react to the particular shortcut or misconception a student just revealed.

## What it does

Students predict before touching the experiment. They then manipulate a real quadratic-optimization bench while an append-only whiteboard preserves the learning trail. The AI Director reads semantic summaries of behavior such as reversals, interval narrowing, and dwell; diagnoses from a reviewed misconception menu; and selects a validated counterexample. Deterministic predicates judge challenges without a model.

The flagship moment starts when a student claims that smaller learning rates are always safe. Only after that prediction is recorded does the Director apply a narrow-canyon counterexample and add the challenge that exposes the missing distinction between stability and useful progress.

## How we built it

- Next.js, React, TypeScript, Zustand, Zod, KaTeX, and Vitest
- OpenAI Responses API for the Director
- OpenAI Realtime over WebRTC for the optional Actor voice channel
- A deterministic Stage Manager for permissions, state, persistence, and local verdicts
- Reviewed lesson-pack assets and a constrained tool protocol rather than runtime UI generation

## Why AI/ML is essential

AI decides when to advance, which known misconception best explains the evidence, which validated counterexample to run, and how to recover from interruptions. The same bench leads to different challenges and dialogue for a bisection strategy versus a single upward yank. Without AI, the product becomes a fixed simulator script and loses its personalized teaching mechanism.

## Challenges

The hardest constraint was preserving a coherent class across three roles. The Stage Manager therefore owns all state and rejects unauthorized or invalid calls. Predictions must exist before counterexamples; conclusions are delivered verbatim; challenge verdicts remain local; and voice failure reuses the same text-path state.

## Accomplishments

- A complete Predict → Experiment → Proven Wrong → Rebuild loop
- Causal ordering preserved and visible on an append-only board
- Behavior-sensitive strategy summaries with no raw pointer stream sent to the model
- Directed experiment recipes that show the diagnosed misconception, selected preset, and rationale
- Deterministic local verdicts and refresh-safe continuation
- Fake-Actor acceptance with zero Realtime calls, plus a separately gated real-voice round

## What we learned

The most effective AI teaching move is often not another explanation. It is choosing the next piece of evidence at the right moment, after a learner has committed to a prediction.

## What's next

Complete the concentrated real-voice confirmation, recruit more first-time learners for qualitative evidence, and add reviewed lesson packs for other abstract STEM concepts without weakening the constrained execution model.

## Submission fields still requiring the entrant

- Public repository URL
- Public video URL (≤2:00)
- Team-member and eligibility details
- Official registration form confirmation
- Final Devpost submission action
