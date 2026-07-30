import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const manifestPath = join(root, "remotion", "film-v2-narration.json");
const outDir = join(root, "public", "video", "film-v2-voiceover");
const finalPath = join(outDir, "concept-lab-film-v2-voiceover-2m.mp3");
const mediaToolsDir = join(root, ".tools", "remotion-media");
const ffmpegPath = join(mediaToolsDir, "ffmpeg.exe");
const ffprobePath = join(mediaToolsDir, "ffprobe.exe");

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

await loadEnv();
const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  throw new Error("OPENAI_API_KEY missing from .env.local, .env, or environment");
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
await mkdir(outDir, { recursive: true });

const onlyFlag = process.argv.indexOf("--only");
const only =
  onlyFlag === -1 ? null : new Set(process.argv[onlyFlag + 1].split(","));
const skipExisting = process.argv.includes("--skip-existing");
const voicedBeats = manifest.beats.filter(
  (beat) => beat.speaker !== "none" && beat.text.trim() !== "",
);

for (const beat of voicedBeats) {
  if (only && !only.has(beat.id)) continue;
  const clipPath = join(outDir, `${beat.id}.mp3`);

  if (!skipExisting) {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_TTS_MODEL || manifest.model,
        voice: manifest.voices[beat.speaker],
        input: beat.text,
        instructions: [
          beat.direction,
          "Speak only the supplied dialogue. Never read performance directions aloud.",
          beat.speaker === "teacher"
            ? "Energetic and animated. Use lively pitch movement, crisp emphasis, and an engaged classroom presence. Keep a clear, full speaking voice with natural projection. Never whisper."
            : "Use natural conversational English with human, uneven timing.",
          "Avoid announcer cadence, theatrical melodrama, and uniform sentence rhythm.",
        ].join(" "),
        response_format: "mp3",
        speed: beat.speed || 1,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `${beat.id}: TTS ${response.status} ${await response.text()}`,
      );
    }
    await writeFile(clipPath, Buffer.from(await response.arrayBuffer()));
  }

  beat.audio = `video/film-v2-voiceover/${beat.id}.mp3`;
  beat.durationSeconds = Number((await durationOf(clipPath)).toFixed(3));
  console.log(
    `${beat.id}: ${beat.durationSeconds.toFixed(3)}s · ${manifest.voices[beat.speaker]}`,
  );
}

const inputs = [
  "-y",
  "-f",
  "lavfi",
  "-i",
  `anullsrc=r=44100:cl=stereo:d=${manifest.durationSeconds}`,
];
for (const beat of voicedBeats) {
  inputs.push("-i", join(outDir, `${beat.id}.mp3`));
}

const filters = voicedBeats.map((beat, index) => {
  const delay = Math.round(beat.startSeconds * 1000);
  return `[${index + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${delay}|${delay}[v${index}]`;
});
const labels = ["[0:a]", ...voicedBeats.map((_, index) => `[v${index}]`)].join(
  "",
);
filters.push(
  `${labels}amix=inputs=${voicedBeats.length + 1}:duration=first:normalize=0,volume=0.95[out]`,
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

manifest.finalAudio =
  "video/film-v2-voiceover/concept-lab-film-v2-voiceover-2m.mp3";
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`Mixed ${manifest.durationSeconds}s voiceover: ${finalPath}`);
