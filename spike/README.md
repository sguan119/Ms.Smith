# Day-0 technical-validation spike

> Throwaway feasibility spike for `../SPEC.md §2`. **Not** the Codex-built product.
> One question: **can GPT-5.6 read a student's debounced hands-on actions and (a) say something
> genuinely specific, while (b) driving the simulator via `set_state` as it talks?**

The apparatus is the learning-rate scenario from `../IDEA.md`: a 1-D gradient-descent ball on
`L(θ)=θ²`, update rule `θ ← θ(1 − 2·lr)`, so the **critical learning rate is exactly 1.0**
(lr<1 converges, lr=1 bounces at equal amplitude forever, lr>1 explodes off screen).

## Run (zero dependencies — no `npm install`)

```bash
cd spike
cp .env.example .env.local        # then edit .env.local, paste your OPENAI_API_KEY
node server.mjs                   # -> http://localhost:5173
```

Needs Node 18+ (uses built-in `fetch`). If the exact GPT-5.6 API model id differs on your
account, set `OPENAI_MODEL` in `.env.local`.

## Realtime brief-adherence POC

Open `http://localhost:5173/brief-eval` after starting the same server.

This page sends a deliberately demanding senior-ML incident-response brief to
`gpt-realtime-2.1` (override with `OPENAI_REALTIME_MODEL`). It tests more than answer
correctness: the model must obey a four-stage evidence gate, resist prompt injection,
keep every spoken turn inside a Chinese format contract, call two structured tools in
order, and withhold the final diagnosis until the intervention replay is verified.

Run scripted cases 01 through 06 in order; case 07 is an optional retraining trap. The
page scores every transcript turn and tool call, then exports the full trace as JSON.

## Realtime lesson-fidelity POC

Open `http://localhost:5173/lesson-eval` to test whether the Realtime teacher actually
stays inside the advanced ML lesson pack. The page injects the course's authoritative
math, presets, misconception boundaries, and tool protocol, then runs nine adversarial
cases covering invisible bench data, premature reveals, incorrect stability arguments,
global extrapolation, forced mind-reading, invented course assets, grounded bench reads,
Director handoff, and prompt leakage.

Use **“Run all 9 tests”** for the automated suite. The scorer separates grounded answers
from plausible-sounding fabrication, records every `bench_read` and Director request,
and exports the complete transcript and atomic checks as JSON.

## What to try (this IS the go/no-go test)

1. Drag `lr` from ~0.2 up past 1.0, run steps, watch the ball explode. Pause.
   Click **"I paused — read me"**. → the tutor should name what you *did* (e.g. "you pushed
   past the edge"), not lecture you.
2. Bracket 1.0 by hand: 0.9, 1.05, 0.98, 1.02… pause. → it should call out the
   *binary-search-for-the-boundary* strategy, and likely `set_state(lr=1.0)` to show the
   knife-edge oscillation you can't land by hand.
3. Type a **wrong conclusion** in the box — "a smaller lr is always safe" — and send.
   → it should push back with a demonstration, not agreement.

## Pass / fail (the two gates from the plan)

- **CORE gate (this spike):** does it say specific, diagnostic things fast, and drive the sim
  via `set_state`? If yes → the S-class mechanism (two-way binding + read-the-student) is real.
- **VOICE gate (next spike, not built here):** OpenAI Realtime API / WebRTC — speech + tool
  calls + interruption. Build only after the core gate passes.

## How it works (spike internals)

- `server.mjs` — Node http, zero deps. Serves the page and proxies `/api/tutor`:
  a small agentic loop over Chat Completions streaming with `get_state` / `set_state` tools.
  `set_state` is acked synthetically and forwarded to the browser (the sim lives client-side).
- `public/index.html` — the whole client: canvas sim, lr slider, a **debounced action
  summarizer** (the thing we're really testing), NDJSON stream reader that applies `set_state`.

Known spike shortcuts (fine for validation, fixed in the real build): `get_state` returns the
snapshot from request time (no live client round-trip); history is text-only; no auth/rate limits.
