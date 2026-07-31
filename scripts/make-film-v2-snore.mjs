import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The film opens on a black frame with Sam still asleep, so the first thing the
// audience hears is him snoring. Exactly one breath, and it is timed to die into
// Ms. Smith's first call: wake-call.mp3 carries 1.05s of leading silence, so the rattle
// runs 0.05→1.03 and "…Sam?" comes in on its tail. One is the whole point — a
// second breath, or the snort he used to wake up on, turns the opening into a
// list of things that happen instead of a room someone talks into.
//
// This used to be synthesised, and the synth is still in git history if it is
// ever wanted back (`git log -- scripts/make-film-v2-snore.mjs`). It was dropped
// because a modelled palate flutter — a pulse train driving resonators — lands
// arithmetically on top of what a four-cylinder engine idling is, and it sounded
// like one. That is fixable in principle and was not worth the time.
//
// PROVENANCE, because the file is committed and the old synth was chosen
// specifically to avoid this question: snore.mp3 is cut from SOURCE below, a
// screen recording made locally. Nothing in this repo establishes a licence for
// it. If the film ships anywhere real, clear it or swap in something with a
// known licence — the cut is one constant below, so replacing it is cheap.
//
// The recording holds four breaths (1.13, 2.40, 3.95, 4.85s). The third has the
// most defined rattle — 34.9Hz, autocorrelation 0.31 — but runs only 0.70s, and
// stretching it to fit drags the flutter down to ~24Hz and back toward the
// engine. The first is 0.98s, which is the length the beat wants, it rattles at
// 32.7Hz, and it is preceded by digital silence so the cut has no seam. Its
// natural shape — swell, peak around two thirds through, decay — is already the
// shape the beat needs, so nothing has to be enveloped on top.

const SOURCE =
  process.argv[2] ??
  "C:/Users/29910/Videos/Desktop/Desktop 2026.07.30 - 20.59.25.02.mp4";

/** The chosen breath, in seconds into SOURCE. */
const CUT = { from: 1.13, to: 2.11 };
/** Where it sits in the 1.15s file, against wake-call.mp3's 1.05s of silence. */
const AT = 0.05;
const OUT_SECONDS = 1.15;

const RATE = 44100;
const length = CUT.to - CUT.from;

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "..", "public", "video", "film-v2-sfx");
const target = join(dir, "snore.mp3");

// highpass — the recording carries rumble under the breath that the film's own
//   low end has no room for.
// lowpass — he is hearing himself from inside his own sleep, so it is dull. Not
//   dull*er*: below ~3.5kHz the rasp goes off the top and the rumble left
//   underneath reads as a cat purring. 3.8kHz muffles the room and keeps the man.
// fades — 15ms on, 70ms off, so the tail thins out under her line instead of
//   stopping and leaving a hole for her to start in.
const filters = [
  `atrim=${CUT.from}:${CUT.to}`,
  "asetpts=N/SR/TB",
  "highpass=f=55",
  "lowpass=f=3800",
  "afade=t=in:st=0:d=0.015",
  `afade=t=out:st=${(length - 0.07).toFixed(3)}:d=0.07`,
  `adelay=${Math.round(AT * 1000)}:all=1`,
  "apad",
  // Downmix and resample *inside* the graph, not as output options, so the
  // measurement below sees the signal that actually gets encoded. Left to the
  // output, the 48k→44.1k resampler runs after the meter, and its intersample
  // overshoot — worth about 3dB on this material — sails straight past it.
  `aresample=${RATE}:out_sample_fmt=fltp`,
  "aformat=channel_layouts=mono",
].join(",");

/**
 * Peak to -1.7dB (0.82), which is where the synth normalised to, so SNORE.volume
 * in remotion/film-v2/sound.ts still balances against the rest of the mix.
 */
const TARGET_PEAK_DB = -1.7;

const run = (binary, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(binary, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(stderr)
        : reject(new Error(`${binary} exited ${code}\n${stderr}`)),
    );
  });

/** The chain, with anything extra tacked on the end, as ffmpeg arguments. */
const chain = (extra) => [
  "-i",
  SOURCE,
  "-vn",
  "-af",
  extra ? `${filters},${extra}` : filters,
  "-t",
  String(OUT_SECONDS),
  "-ac",
  "1",
  "-ar",
  String(RATE),
];

/**
 * True peak of the chain in dB. astats rather than volumedetect: volumedetect
 * clamps, and the number worth knowing here is the one above 0dBFS.
 */
const peakOf = async (extra) => {
  const stderr = await run("ffmpeg", [
    "-hide_banner",
    ...chain(extra ? `${extra},astats` : "astats"),
    "-f",
    "null",
    "-",
  ]);
  const match = stderr.match(/Peak level dB:\s*(-?[\d.]+)/);
  if (!match) throw new Error(`no peak in astats output:\n${stderr}`);
  return Number(match[1]);
};

// Measured rather than hard-coded, because the number is not the one you would
// guess and it moves whenever CUT does. The source is a normalised master that
// already touches full scale, and highpass/lowpass are IIR — their ringing
// overshoots, so this chain peaks *above* 0dBFS (+1.4dB as cut) and a gain
// eyeballed from the trimmed audio alone clips it. Measure, then scale.
const peak = await peakOf();
const gain = TARGET_PEAK_DB - peak;

await mkdir(dir, { recursive: true });
await run("ffmpeg", [
  "-y",
  "-v",
  "error",
  ...chain(`volume=${gain.toFixed(2)}dB`),
  "-codec:a",
  "libmp3lame",
  "-b:a",
  "192k",
  target,
]);

console.log(
  `snore: ${target}  (chain peaked ${peak.toFixed(2)}dB, applied ${gain.toFixed(2)}dB)`,
);
