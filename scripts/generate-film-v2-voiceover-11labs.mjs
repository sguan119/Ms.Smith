// ElevenLabs v3 pass at the film-v2 voiceover.
// Timing/ids come from remotion/film-v2-narration.json; the text below is the
// same dialogue re-written with v3 audio tags so the delivery lives in the
// prompt instead of a separate `instructions` field.
//
//   node scripts/generate-film-v2-voiceover-11labs.mjs [--only id,id] [--skip-existing] [--speed 1.12]
//
// Writes clips + a mixed preview into public/video/film-v2-voiceover-11labs/
// and leaves the OpenAI take untouched.
//
// v3 has no `speed` parameter, so pace is an ffmpeg atempo pass after the fact.
// Untouched API audio lands in raw/ — re-running with a different --speed
// re-stretches from there instead of spending credits again.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const manifestPath = join(root, "remotion", "film-v2-narration.json");
const outDir = join(root, "public", "video", "film-v2-voiceover-11labs");
const rawDir = join(outDir, "raw");
const finalPath = join(outDir, "ms-smith-film-v2-voiceover-2m.mp3");
const takeManifestPath = join(outDir, "narration-11labs.json");
const backupManifestPath = join(root, "remotion", "film-v2-narration.openai.json");
const FINAL_AUDIO =
  "video/film-v2-voiceover-11labs/ms-smith-film-v2-voiceover-2m.mp3";
const mediaToolsDir = join(root, ".tools", "remotion-media");
const ffmpegPath = join(mediaToolsDir, "ffmpeg.exe");
const ffprobePath = join(mediaToolsDir, "ffprobe.exe");

const MODEL = process.env.ELEVENLABS_MODEL || "eleven_v3";

// Cast picked by ear from scripts/audition-11labs-voices.mjs.
const VOICES = {
  teacher: { id: "cgSgspJ2msm6clMCkdW9", name: "Jessica" },
  student: { id: "bIHbv24MWmeRgasZH58o", name: "Will" },
  narrator: { id: "nPczCjzI2devNBz1zQrb", name: "Brian" },
};

// Same lines, delivery folded in as v3 audio tags.
const TAGGED = {
  "wake-call": '[softly] …Sam? <break time="1.0s" /> [warm, amused] Sam.',
  "wake-tease": "[dry, playful] Morning. [teasing] …Good dream?",
  "recap-q": "[groggy, embarrassed] Wait... [more awake now] where were we?",
  "recap-a":
    "[bright, warm] Learning rate — how big a step the model dares to take. [reassuring] …Here, I'll catch you up.",
  "bench-expand":
    "[leaning in, conspiratorial] Words stop helping right about here. …Let me show you.",
  "canyon-setup":
    "[clear, demonstrating] Same step size. New terrain. [curious] Watch the ball.",
  "canyon-read":
    "[amused] See the zigzag? Stable... [wry] but painfully slow.",
  "eta-drag":
    "[focused] Push the step size up a touch… [satisfied] and the path tightens.",
  handoff:
    "[mischievous] Your turn. Push eta higher. [grinning] Go on — break something.",
  "break-try":
    "[quietly, absorbed] Okay... point one eight... point two two—",
  "break-oops": "[startled] Oh— [quietly, deflating] no.",
  "rescue-read":
    "[delighted] There — you found the edge. [teacherly] Past point two, the steep direction can't hold.",
  "rescue-fix":
    "[calm] Momentum to the rescue... [warm] That edge you hit? The stability boundary. [quiet pride] You found it yourself.",
  exit: '[warm, sincere] Stuck again? …Just call me. <break time="0.6s" /> I\'m always here.',
  "outro-why":
    "[measured, reflective] Based on the N C E S report, STEM Attrition — forty-eight percent of STEM undergraduates walk away, most in their first years. [quietly] …Not because they aren't smart. [with conviction] Because when they got stuck — nothing stopped for them.",
  "outro-tutor":
    "[even, unhurried] The classic fix is one-on-one tutoring — [conceding] and it works: two full standard deviations. [turning] But it can't scale… [slowly] and even the best tutor can't make an abstraction move the moment you need to see it.",
  "outro-how":
    "[matter-of-fact, confident] Everything you just watched is the real product: an AI teacher driving a live board and lab bench through semantic tools — [emphatic] reading every move you make.",
  "outro-vision":
    "[quiet, sincere] Ms. Smith. A teacher who stops for you. …And for the classrooms that never had one — [warmly, a promise] we're bringing a teacher there.",
};

const VOICE_SETTINGS = {
  teacher: { stability: 0.5, similarity_boost: 0.75, use_speaker_boost: true },
  student: { stability: 0.5, similarity_boost: 0.75, use_speaker_boost: true },
  narrator: { stability: 0.5, similarity_boost: 0.8, use_speaker_boost: true },
};

async function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    try {
      const raw = await readFile(join(root, name), "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
        if (!match || process.env[match[1]]) continue;
        let value = match[2].trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        process.env[match[1]] = value;
      }
    } catch {}
  }
}

function run(binary, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${binary} exited ${code}\n${stderr}`));
    });
  });
}

async function durationOf(path) {
  const result = await run(ffprobePath, [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    path,
  ]);
  return Number.parseFloat(result.stdout.trim());
}

/**
 * Windows hands out EBUSY/UNKNOWN on this file whenever an editor or a running
 * Remotion studio happens to have it open — and this write lands at the end of
 * a long run, so failing it throws away the whole re-time. Wait the lock out.
 */
async function writeFileWithRetry(path, contents, attempts = 12) {
  for (let i = 1; ; i += 1) {
    try {
      return await writeFile(path, contents, "utf8");
    } catch (error) {
      const locked = ["EBUSY", "EPERM", "UNKNOWN"].includes(error.code);
      if (!locked || i === attempts) throw error;
      if (i === 1) console.log(`  ${path} is locked — waiting…`);
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

await loadEnv();
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  throw new Error("ELEVENLABS_API_KEY missing from .env.local, .env, or environment");
}

const manifestRaw = await readFile(manifestPath, "utf8");
const manifest = JSON.parse(manifestRaw);
await mkdir(rawDir, { recursive: true });

const onlyFlag = process.argv.indexOf("--only");
const only =
  onlyFlag === -1 ? null : new Set(process.argv[onlyFlag + 1].split(","));
const skipExisting = process.argv.includes("--skip-existing");
// --retime rewrites film-v2-narration.json to this take: new starts, new
// lengths, new audio paths. cues.ts and FILM_SECONDS are derived from that
// file, so the staging and the composition length follow on their own.
const retime = process.argv.includes("--retime");
const speedFlag = process.argv.indexOf("--speed");
const speed = speedFlag === -1 ? 1.12 : Number(process.argv[speedFlag + 1]);
if (!(speed >= 0.5 && speed <= 2)) {
  throw new Error(`--speed must be between 0.5 and 2 (got ${speed})`);
}
const voicedBeats = manifest.beats.filter(
  (beat) => beat.speaker !== "none" && beat.text.trim() !== "",
);

const missing = voicedBeats.filter((beat) => !TAGGED[beat.id]);
if (missing.length) {
  throw new Error(`No tagged text for: ${missing.map((b) => b.id).join(", ")}`);
}

const take = { model: MODEL, voices: VOICES, speed, beats: [] };

for (const beat of voicedBeats) {
  const clipPath = join(outDir, `${beat.id}.mp3`);
  const rawPath = join(rawDir, `${beat.id}.mp3`);
  const voice = VOICES[beat.speaker];
  const text = TAGGED[beat.id];
  const selected = !(only && !only.has(beat.id));

  if (selected && !skipExisting) {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voice.id}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          model_id: MODEL,
          voice_settings: VOICE_SETTINGS[beat.speaker],
        }),
      },
    );
    if (!response.ok) {
      throw new Error(
        `${beat.id}: TTS ${response.status} ${await response.text()}`,
      );
    }
    await writeFile(rawPath, Buffer.from(await response.arrayBuffer()));
  }

  // Re-stretch every beat, not just the freshly fetched ones, so a bare
  // --speed change repaces the whole film off the cached raw takes.
  await run(ffmpegPath, [
    "-y",
    "-i",
    rawPath,
    "-filter:a",
    `atempo=${speed}`,
    "-codec:a",
    "libmp3lame",
    "-b:a",
    "192k",
    clipPath,
  ]);

  const durationSeconds = Number((await durationOf(clipPath)).toFixed(3));
  take.beats.push({
    id: beat.id,
    scene: beat.scene,
    speaker: beat.speaker,
    startSeconds: beat.startSeconds,
    text,
    audio: `video/film-v2-voiceover-11labs/${beat.id}.mp3`,
    durationSeconds,
    openaiDurationSeconds: beat.durationSeconds,
  });
  console.log(
    `${beat.id}: ${durationSeconds.toFixed(3)}s · ${voice.name}` +
      (beat.durationSeconds
        ? ` (openai ${beat.durationSeconds.toFixed(3)}s)`
        : ""),
  );
}

const measured = new Map(take.beats.map((beat) => [beat.id, beat]));

if (retime) {
  // Keep the OpenAI schedule recoverable — re-timing overwrites the only copy
  // of its measured lengths, and a re-run would then chain off this take.
  try {
    await readFile(backupManifestPath, "utf8");
  } catch {
    await writeFile(backupManifestPath, manifestRaw, "utf8");
    console.log(`Backed up the OpenAI schedule: ${backupManifestPath}`);
  }

  // Every silence in the film — the beat between "Sam?" and "Sam.", the space
  // the morph sits in — is the gap from one beat's end to the next beat's
  // start. Hold those constant and slide the starts, and the film keeps its
  // rhythm at the new line lengths instead of just not overlapping. The
  // picture-only beats (morph, reveal) carry no duration, so they travel as
  // points on the same chain.
  const originalEnd = (beat) =>
    beat.startSeconds + (beat.durationSeconds ?? 0);
  const gaps = manifest.beats.map((beat, i) =>
    i === 0 ? beat.startSeconds : beat.startSeconds - originalEnd(manifest.beats[i - 1]),
  );
  const tail = manifest.durationSeconds - originalEnd(manifest.beats.at(-1));

  let cursor = 0;
  manifest.beats.forEach((beat, i) => {
    const start = Number((cursor + gaps[i]).toFixed(3));
    const clip = measured.get(beat.id);
    if (start !== beat.startSeconds) {
      console.log(
        `  ~ ${beat.id}: ${beat.startSeconds.toFixed(2)}s -> ${start.toFixed(2)}s`,
      );
    }
    beat.startSeconds = start;
    if (clip) {
      beat.audio = clip.audio;
      beat.durationSeconds = clip.durationSeconds;
      clip.startSeconds = start;
    }
    cursor = start + (beat.durationSeconds ?? 0);
  });

  manifest.durationSeconds = Number((cursor + tail).toFixed(3));
  manifest.model = MODEL;
  manifest.voices = Object.fromEntries(
    Object.entries(VOICES).map(([role, voice]) => [role, voice.id]),
  );
  manifest.finalAudio = FINAL_AUDIO;
  await writeFileWithRetry(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Re-timed film to ${manifest.durationSeconds}s: ${manifestPath}`);
}

// Flag beats that run into the next cue.
for (let i = 0; i < take.beats.length - 1; i += 1) {
  const beat = take.beats[i];
  const gap =
    take.beats[i + 1].startSeconds - beat.startSeconds - beat.durationSeconds;
  if (gap < 0) {
    console.log(`  ! ${beat.id} overruns next cue by ${(-gap).toFixed(2)}s`);
  }
}

const inputs = [
  "-y",
  "-f",
  "lavfi",
  "-i",
  `anullsrc=r=44100:cl=stereo:d=${manifest.durationSeconds}`,
];
for (const beat of take.beats) {
  inputs.push("-i", join(outDir, `${beat.id}.mp3`));
}

const filters = take.beats.map((beat, index) => {
  const delay = Math.round(beat.startSeconds * 1000);
  return `[${index + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${delay}|${delay}[v${index}]`;
});
const labels = ["[0:a]", ...take.beats.map((_, index) => `[v${index}]`)].join(
  "",
);
filters.push(
  `${labels}amix=inputs=${take.beats.length + 1}:duration=first:normalize=0,volume=0.95[out]`,
);

await run(ffmpegPath, [
  ...inputs,
  "-filter_complex",
  filters.join(";"),
  "-map",
  "[out]",
  "-t",
  String(manifest.durationSeconds),
  "-codec:a",
  "libmp3lame",
  "-b:a",
  "192k",
  finalPath,
]);

take.durationSeconds = manifest.durationSeconds;
take.finalAudio = FINAL_AUDIO;
await writeFile(takeManifestPath, `${JSON.stringify(take, null, 2)}\n`, "utf8");
console.log(`Mixed ${manifest.durationSeconds}s voiceover: ${finalPath}`);
