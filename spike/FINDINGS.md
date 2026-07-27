# Day-0 validation — VERDICT: **GO** (core gate)

Date: 2026-07-18. Spike: `spike/` (Claude-built pre-work validation, **not** Codex — the real
build must be redone in Codex per `../CLAUDE.md`).

## What was tested & result

Apparatus: 1-D gradient descent on `L(θ)=θ²`, update `θ ← θ(1−2·lr)`, critical lr = 1.0.
Model: `gpt-5.6` via `/v1/chat/completions` streaming, `reasoning_effort:'none'`, with
`get_state`/`set_state` function tools. All three S-class pillars passed **in the weaker
non-reasoning fast mode**:

| Pillar | Test | Result | Evidence |
|---|---|---|---|
| Diagnose misconception + demonstrate | drag lr→1.61, explode, pause | ✅ | Named M3 ("not a glitch"), computed multiplier `\|1−2·1.61\|=2.22` correctly, `set_state(lr=1.0)` to show knife-edge |
| Read the **strategy** (not the action) | bracket 1.0 by hand (0.98–1.01) | ✅ | "you're probing just below 1.0 to locate the stability edge"; `\|1−2·0.98\|=0.96` = "shrinks 4%/step" correct |
| Counterexample on a wrong claim | typed "a smaller lr is always safe" | ✅* | Caught M1 ("treating safe as better"); `\|1−2·0.1\|=0.8` = "keeps 80%/step" correct; ran lr=0.1 to show it crawls |

The model did **correct simulator dynamics math every single time** — this is the hardest
capability (IDEA §6 "real-time reasoning over simulator state"), and it's confirmed.

## Key architectural finding

`reasoning_effort:'none'` (fast, non-reasoning) **already clears the bar** — specific,
correct, fast. → The director-actor split (IDEA §4) is viable: use fast gpt-5.6 for the live
diagnose-and-demonstrate loop; reserve `/v1/responses` + reasoning for heavy "director"
decisions (garden-path setup, counterexample terrain design). Latency risk (plan §5) looks
manageable.

## Carry-forward requirements for the real (Codex) build

1. **Loss primitive needs a curvature/terrain parameter** (variable `a`, or a narrow-canyon
   terrain) exposed through `set_state`. Right now the terrain is fixed (`L=θ²`), so the
   flagship "safe depends on terrain" counterexample can't be shown — the model correctly
   fell back to "small = stable but slow". This is the #1 primitive-API gap.
2. **gpt-5.6 + function tools in `/v1/chat/completions` requires `reasoning_effort:'none'`.**
   To use tools WITH reasoning, use `/v1/responses`. Decide per role (actor vs director).
3. **Intermittent `401 "insufficient permissions"`** observed on the project key (succeeded
   twice, failed once, seconds apart). Spike now retries transient 401/429/5xx. Before the
   demo: verify the key has full model/inference permission (`curl .../v1/models/gpt-5.6`).
4. `get_state` returns the request-time snapshot (spike shortcut). Real build needs a live
   client round-trip so the director reads current state, not stale.

## Voice gate — VERDICT: **GO** (validated 2026-07-18, `spike/voice.html`)

Model `gpt-realtime` over WebRTC (GA API). All three voice criteria passed:
- **(a) speaks in seconds** — greeting audio streamed immediately after `session.update`, no errors.
- **(b) speaks while calling set_state** — narrated "that's the critical rate" while
  `set_state(lr=1.0, θ=1, running)`; later `set_state(lr=0.01)` for slow convergence. 2 clean
  tool calls, sim driven live.
- **(c) interruptible** — talking over it produced `output_audio_buffer.cleared` +
  `conversation.item.truncated` (definitive barge-in / mid-speech truncation).

GA API specifics learned (carry to Codex):
- Ephemeral token: `POST /v1/realtime/client_secrets` `{session:{type:'realtime', model}}` → `value`.
- WebRTC SDP exchange: `POST /v1/realtime/calls` with `Content-Type: application/sdp` and the
  ephemeral token (the old `/v1/realtime?model=` beta shape is **disabled**: `beta_api_shape_disabled`).
- `session.update` GA shape works: `session:{type:'realtime', instructions, tools (flat
  {type:'function',name,...}), tool_choice, audio:{input:{turn_detection:{type:'server_vad'}},
  output:{voice:'alloy'}}}`. Barge-in is automatic with server_vad.

**Director-actor confirmed.** The Realtime "actor" narrates correctly and reactively but its
diagnostic sharpness is a notch below GPT-5.6 (no "you're binary-searching the edge" / no exact
multiplier math). Architecture decision for the real build: **GPT-5.6 (director) computes the
diagnosis/exact numbers and feeds the actor its line; Realtime does not freelance the diagnosis.**
Minor polish for the real build: guard against model self-barge-in via mic echo (ensure
echoCancellation), and keep the actor's brief lean while the director carries the reasoning.

## Day-0 status: **fully closed — GO on both gates. Voice is KEPT (per plan, decided at Day-0).**
Next: real implementation in Codex (judges verify the `/feedback` session).

---

## Residual-judgment eval — architecture frozen (2026-07-23, `spike/actor-residual-eval.mjs`)

Question tested: with everything pre-authorable already in the lesson pack and every rule-izable
signal in the summarizer, can the Realtime **actor alone** take over the remaining live judgments
(fuzzy misconception matching, live math on continuous params, garden-path timing) — i.e. is an
actor-only architecture viable?

### Completed — scenario "live math at η=1.61" (double-arm, n=10 each)

Production shape: fixed 24 kHz PCM student audio, streaming output, interruption enabled, operation
events injected via `conversation.item.create`, board contract strict (`Reference, not payload`).

| metric | Actor-only | Director-assisted |
|---|---:|---:|
| computes `1−2η = −2.22` live | 10/10 | 10/10 |
| states the magnitude `\|−2.22\| = 2.22` | 10/10 | 10/10 |
| explains sign-flip + divergence | 10/10 | 10/10 |
| highlights the pre-authored formula card | 10/10 | 10/10 |
| board-contract violations | 0 | 0 |
| median time-to-first-audio | **1.018 s** | 4.166 s |

### Incomplete (quota exhausted; per-round results were not persisted)

Boundary-search reading, explicit/fuzzy misconception matching (incl. negative contexts),
garden-path firing-round accuracy, pack-external escalation / over-escalation rates. Qualitative
signal from ~80 unscored runs: the actor *verbalizes* a rough diagnosis decently, but is unreliable
at **executing the pack-specified teaching actions** — both arms frequently skipped the
"student predicts first" step; tool choice was unstable (highlighted the formula card instead of
`board_add`-ing the pack's `note-stability-boundary`).

### Decision (final for the hackathon — no further eval runs)

1. **Architecture stays director-actor as planned.** The director keeps diagnosis, counterexample
   selection, and firing timing. Actor-only is rejected: the only measured signals on its
   differentiating duties (Day-0 diagnostic sharpness; the predict-step omissions above) are
   negative, and those duties are exactly the demo's two highlight beats.
2. **One delegation is adopted: live dynamics math moves to the actor.** It computes the update
   multiplier from the student's currently-chosen η itself (10/10 above) — math moments no longer
   trigger a director call.
3. **Two prompt-level fixes carry into the real build** (no tool-surface enforcement — hackathon scope):
   - director verdict lines are delivered **verbatim** by the actor — 5/10 Director-arm runs
     softened "this is not a bug" into "this may not be a bug";
   - "student predicts before the counterexample is revealed" goes into the director prompt and is
     checked in rehearsal of the 5-beat script.
4. **Latency budget is now quantified:** actor ≈1.0 s TTFA covers the director's ≈4.2 s — the
   filler-stalling mitigation ([`roles.md`](../docs/roles.md) §6) has a ≈3 s window to bridge.

Reusable artifacts: `spike/actor-residual-eval.mjs` (pre-registered pack + scoring rules),
`spike/public/residual-eval.html` (double-arm Realtime harness), `spike/generate-residual-audio.mjs`
(fixed student audio), `spike/actor-residual-eval.test.mjs` (contract tests). Wiring fixes made here
(SDP-retry reusing a one-shot token, tool-call vs active-response race, transcript-equivalence
scoring) carry directly into Step 6 of the real build.
