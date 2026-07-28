# G1/G2 zero-Realtime fallback acceptance — 2026-07-28

## Scope and method

- Browser: the user's Chrome, controlled through ChatGPT in Chrome DOM-CUA.
  Playwright was not used.
- Route variants:
  - G1: `/classroom?test=e2e&fallback=rt-secret`
  - G2: `/classroom?test=e2e&fallback=microphone-permission`
- Actor: `FakeActorSession` only. Its deterministic connect failures have no
  `fetch`, microphone, WebRTC, SDP, audio, or Realtime dependency.
- Director: scripted text Director for the browser round. This exercises the
  same Stage Manager text path as the live gpt-5.6 Director without another
  paid model call; `app/api/director/route.ts` remains pinned to `gpt-5.6`.
- Network counters in both final states:
  - `Realtime network calls: 0`
  - `Fake Actor network calls: 0`
- Chrome console errors in both rounds: **0**.

## G1 — `/api/rt-secret` failure

Result: **PASS**

1. Reset the isolated class and establish main-path state: round-bowl bench,
   fixed challenge, wrong prediction, `eta=1.1`, and a local fail verdict.
2. Invoke voice. The fake Actor deterministically models
   `/api/rt-secret` returning HTTP 503 without making a request.
3. Chrome shows the honest `Voice unavailable — text Director active` notice
   with the exact simulated failure reason.
4. The harness reports `Channel continuity: preserved`: the board snapshot and
   declared bench state are byte-equal and the complete prior conversation is
   still a prefix of the post-fallback conversation.
5. Continue by keyboard with `Small learning rates are always safe`, then
   `Apply the canyon now`; the recipe appears after the prediction.
6. Complete the canyon verdict locally. Final state: 2 boards, 1 legal recipe,
   3 predictions, `Canyon after safe prediction: yes`, and the verdict execution
   records `directorCalls=0`.

Evidence: `g1-rt-secret-zero-network.png`.

## G2 — microphone permission denied

Result: **PASS**

1. Reset the isolated class and invoke voice under the deterministic
   `microphone-permission` denial mode.
2. Chrome shows the exact permission-denied reason and keeps the microphone
   control disabled while the keyboard composer remains active.
3. The harness reports `Channel continuity: preserved`, matching G1's state
   continuity contract.
4. Complete the same fixed path through the keyboard text channel: prediction,
   `eta=1.1`, semantic bisection summary, safe-rate claim, directed canyon,
   local verdict, then `What should I try next?`.
5. The class responds to the next-step message without a crash, reset, blank
   screen, state fork, real Director call, or Realtime call.

Evidence: `g2-microphone-denied-keyboard.png`.

## Deterministic regression coverage

`tests/actor/fake-fallback-browser.test.ts` covers both connect-failure modes,
their exact fallback reasons, fallback state transition, and zero Actor network
calls. Existing Actor and Stage Manager continuity tests continue to cover
production connection failures and board/bench/conversation preservation.
