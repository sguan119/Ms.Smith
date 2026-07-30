import { spawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The film opens on a black frame with Sam still asleep, so the first thing the
// audience hears is him snoring. Exactly one breath, and it is timed to die into
// Ms. Smith's first call: wake-call.mp3 carries 1.05s of leading silence, so the rattle
// runs 0.05→1.05 and "…Sam?" comes in on its tail. One is the whole point — a
// second breath, or the snort he used to wake up on, turns the opening into a
// list of things that happen instead of a room someone talks into.
//
// It is synthesised rather than sampled so it stays in the repo without a
// licence question, and so its length lines up with the beat instead of the
// other way round.
//
// The soft palate does not vibrate, it *slaps*: it is blown shut and falls open
// again ~35 times a second, and each closure is an edge, not a curve. So this
// models a pulse train — sharp, slightly irregular puffs of air — driving four
// resonators (chest, throat, nose, and the rasp up top). The harmonics that come
// off those edges are the whole sound; a snore you recognise carries real energy
// past 2kHz.
//
// This is worth spelling out because the obvious way to build it is wrong in a
// specific, funny way. Amplitude-modulate some noise with a smooth ~25Hz sine,
// low-pass the result, and you have not built a snore: you have built a cat
// purring, which is 25Hz smooth modulation of a low rumble almost exactly. What
// separates them is edges and air — the slap's harmonics, the turbulence hissing
// between slaps, and enough top end left alive to hear both. Keep the low-pass
// above ~3.5kHz and the rattle irregular, or the cat comes back.
//
// Everything is deterministic (seeded noise), so re-running this writes a
// byte-identical file.

const RATE = 44100;
const OUT_SECONDS = 1.15;

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const dir = join(root, "public", "video", "film-v2-sfx");
const target = join(dir, "snore.mp3");

// --- synthesis --------------------------------------------------------------

/** Seeded LCG in [-1, 1). Never Math.random: the file has to be reproducible. */
const makeNoise = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x80000000 - 1;
  };
};

/**
 * Two-pole resonator, normalised so every one of them peaks at about the same
 * level whatever it is tuned to — the mix gains below are then the only thing
 * setting the balance. `bandwidth` is in Hz: narrow rings on after the pulse
 * that hit it, wide just colours it.
 */
const makeResonator = () => {
  let y1 = 0;
  let y2 = 0;
  return (input, frequency, bandwidth) => {
    const r = Math.exp((-Math.PI * bandwidth) / RATE);
    const theta = (2 * Math.PI * frequency) / RATE;
    const y =
      input * (1 - r) * Math.sin(theta) + 2 * r * Math.cos(theta) * y1 - r * r * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
};

/**
 * One palate slap, as a fraction `p` of the way through its cycle: blown open
 * over the first `OPEN` of its `duty`, then dropped shut. The closure is a
 * corner rather than a curve, and that corner is where the harmonics come from —
 * round it off and the rattle turns back into a hum.
 */
const OPEN = 0.62;
const slap = (p, duty) => {
  if (p >= duty) return 0;
  const t = p / duty;
  if (t < OPEN) return 0.5 * (1 - Math.cos((Math.PI * t) / OPEN));
  return Math.cos((Math.PI * (t - OPEN)) / (2 * (1 - OPEN)));
};

/** 0 → 1 → 0 across a breath: slow swell, slightly longer fall. */
const envelope = (local, attack, release) => {
  if (local < attack) {
    const x = local / attack;
    return x * x * (3 - 2 * x);
  }
  if (local > 1 - release) {
    const x = (1 - local) / release;
    return x * x * (3 - 2 * x);
  }
  return 1;
};

const lerp = (a, b, x) => a + (b - a) * x;

/**
 * One breath, added into `buffer` at `at` seconds.
 *
 * `rattle` sweeps because the palate tightens as the breath peaks, and `formant`
 * tunes the whole airway at once — the other three resonators are pinned to
 * ratios of it, so raising it moves him from a heavy man to a smaller one
 * instead of detuning his head.
 */
const breath = (
  buffer,
  at,
  {
    length,
    gain,
    rattle: [rattleFrom, rattleTo],
    duty,
    formant,
    hiss = 0,
    attack = 0.3,
    release = 0.36,
  },
) => {
  const noise = makeNoise(0x5eed1a7e + Math.round(at * 1000));
  const wobble = makeNoise(0xb1ea7e21 + Math.round(at * 1000));
  const chest = makeResonator();
  const throat = makeResonator();
  const nose = makeResonator();
  const rasp = makeResonator();
  const airway = makeResonator();
  const start = Math.round(at * RATE);
  const total = Math.round(length * RATE);

  let phase = 0;
  // Re-rolled on every closure. Nobody snores to a click track, and it is the
  // metronomic version that sounds feline: the irregularity is doing as much
  // work here as the timbre is.
  let slapGain = 1;
  let slapRate = 1;

  for (let i = 0; i < total; i += 1) {
    const index = start + i;
    if (index >= buffer.length) break;
    const local = i / total;
    const env = envelope(local, attack, release);

    phase += (lerp(rattleFrom, rattleTo, local) * slapRate) / RATE;
    if (phase >= 1) {
      phase -= 1;
      slapGain = 0.74 + 0.4 * Math.abs(wobble());
      slapRate = 1 + 0.11 * wobble();
    }

    // Air forced through the gap, so the puff is noisy rather than a clean buzz.
    const puff = slap(phase, duty) * slapGain;
    const excite = puff * (0.55 + 0.95 * noise());

    const body =
      chest(excite, formant * 0.4, 70) * 0.85 +
      throat(excite, formant, 130) * 1 +
      nose(excite, formant * 3.1, 260) * 0.66 +
      rasp(excite, formant * 7.6, 620) * 0.46;

    // The airway between slaps: he is still breathing in while the palate is
    // open, and that steady turbulence is the tell. A purr has none of it.
    const air =
      airway(noise(), 1250 + 900 * local, 1600) * hiss * (0.42 + 0.58 * puff);

    const sample = (body + air) * env * gain;
    buffer[index] += Math.tanh(sample * 1.6) / 1.6;
  }
};

const buffer = new Float32Array(Math.round(OUT_SECONDS * RATE));

// The one breath. A long release rather than a separate exhale, so it thins out
// under her voice instead of finishing and leaving a hole for her to start in.
breath(buffer, 0.05, {
  length: 1,
  gain: 1,
  rattle: [31, 42],
  duty: 0.34,
  formant: 285,
  hiss: 0.6,
  attack: 0.26,
  release: 0.46,
});

// Heard from inside his own sleep, so it is dull — but only dull. The low-pass
// used to sit at 2.4kHz, which took the rasp off the top and left the rumble
// underneath sounding like a cat; at 3.8kHz the room is still muffled and he
// still sounds like a man.
const dull = 1 - Math.exp((-2 * Math.PI * 3800) / RATE);
const rumble = 1 - Math.exp((-2 * Math.PI * 55) / RATE);
let low = 0;
let bass = 0;
for (let i = 0; i < buffer.length; i += 1) {
  low += dull * (buffer[i] - low);
  bass += rumble * (low - bass);
  buffer[i] = low - bass;
}

let peak = 0;
for (const sample of buffer) peak = Math.max(peak, Math.abs(sample));
const normalise = peak > 0 ? 0.82 / peak : 1;

const fadeIn = Math.round(0.015 * RATE);
const fadeOut = Math.round(0.07 * RATE);
const pcm = Buffer.alloc(buffer.length * 2);
for (let i = 0; i < buffer.length; i += 1) {
  const edge =
    Math.min(1, i / fadeIn) * Math.min(1, (buffer.length - i) / fadeOut);
  const value = Math.max(-1, Math.min(1, buffer[i] * normalise * edge));
  pcm.writeInt16LE(Math.round(value * 32767), i * 2);
}

// --- write ------------------------------------------------------------------

const wav = Buffer.alloc(44 + pcm.length);
wav.write("RIFF", 0);
wav.writeUInt32LE(36 + pcm.length, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); // PCM
wav.writeUInt16LE(1, 22); // mono
wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(pcm.length, 40);
pcm.copy(wav, 44);

const scratch = join(tmpdir(), `film-v2-snore-${process.pid}.wav`);
await writeFile(scratch, wav);
await mkdir(dir, { recursive: true });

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
        ? resolve()
        : reject(new Error(`${binary} exited ${code}\n${stderr}`)),
    );
  });

try {
  await run("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    scratch,
    "-codec:a",
    "libmp3lame",
    "-b:a",
    "192k",
    target,
  ]);
} finally {
  await rm(scratch, { force: true });
}

console.log(`snore: ${target}`);
