# Fake-Actor M causal rough cut — 2026-07-28

## Scope

This filing closes the remaining non-Realtime recording gap in M15. The MP4 is a bounded, continuous visual rough cut assembled from causally ordered captures taken during one Chrome session. Every application action was performed in the user's Chrome through DOM-CUA; Playwright was not used.

The test session used `/classroom?test=e2e`, the deterministic Director, and the local `FakeActorSession`. The recording deliberately does not exercise the real voice path, create a Realtime session, or send audio.

## Artifacts

| Artifact | Purpose |
| --- | --- |
| `fake-actor-m-causal-rough-cut-2026-07-28.mp4` | 39.034-second H.264 rough cut of the fixed causal path, fallback, and refresh restore |
| `fake-actor-m-causal-contact-sheet-2026-07-28.jpg` | Keyframes extracted from the encoded MP4 |
| `fake-actor-zero-network-closeup-2026-07-28.png` | Readable final harness evidence for both zero-network counters and restored invariants |
| `recording-manifest.json` | Machine-readable metadata, hashes, and verification result |

## Video/action ledger

The video holds each real Chrome capture for three seconds so that the classroom, challenge card, and deterministic harness are readable.

| Video time | Capture UTC | Visible action / evidence |
| --- | --- | --- |
| 00:00–00:03 | 07:33:58.486 | Clean FakeActor classroom opening |
| 00:03–00:06 | 07:34:06.714 | Fake Actor transcript; network counter remains zero |
| 00:06–00:09 | 07:34:12.606 | Fixed-path bench and challenge seeded |
| 00:09–00:12 | 07:34:19.484 | Wrong prediction selected; prediction count becomes one |
| 00:12–00:15 | 07:34:24.440 | `η=1.1` produces the local fail verdict; `directorCalls=0` |
| 00:15–00:18 | 07:34:29.941 | Semantic bisection summary; three summaries and `rawPointer=false` |
| 00:18–00:21 | 07:34:48.555 | `small learning rates are always safe` typed in the real composer |
| 00:21–00:24 | 07:35:10.755 | Typed claim confirmed and recorded before the canyon |
| 00:24–00:27 | 07:35:15.829 | Directed canyon appears; recipe count becomes one; `Canyon after safe prediction: yes` |
| 00:27–00:30 | 07:35:21.777 | Canyon verdict produced locally; `directorCalls=0` |
| 00:30–00:33 | 07:35:27.596 | Experiment recipe drawer open with the causal record |
| 00:33–00:36 | 07:35:40.078 | Honest deterministic Director 503 fallback with state retained |
| 00:36–00:39 | 07:36:00.882 | Page refresh restores two boards, three predictions, one recipe, and the fallback history |

## Zero-Realtime evidence

The final close-up visibly records:

- `Realtime network calls: 0`
- `Fake Actor network calls: 0`
- `Canyon after safe prediction: yes`
- `recipes legal`
- `raw pointer absent`
- one active board after refresh

No `/v1/realtime/calls`, `/api/rt-secret`, microphone, WebRTC, or audio request was made during this recording. The real Realtime/voice acceptance remains isolated in group O.

## Verification

The MP4 was probed with `ffprobe-static` and decoded end to end with `ffmpeg-static -v error -i <video> -f null NUL`.

| Property | Result |
| --- | --- |
| Container | MP4 (`mov,mp4,m4a,3gp,3g2,mj2`) |
| Codec | H.264 |
| Pixel format | `yuv420p` |
| Resolution | 2560×1272 |
| Frame rate | 30 fps |
| Frame count | 1171 |
| Duration | 39.034 seconds |
| Decode | PASS; zero decoder errors |
| File size | 1,303,139 bytes |
| SHA-256 | `040D306F14282325CB505FDD9C5320911DC9A7822D802DE01422F482BF1B2FBA` |

This is a deterministic non-Realtime rough cut, not a substitute for the deferred real-voice portions of M2, M3, M13, or N11 and not an unfamiliar-user/A4 recording.
