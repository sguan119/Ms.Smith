import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const scriptPath = join(root, "remotion", "voiceover-script.json");
const outDir = join(root, "public", "video", "voiceover");
const finalPath = join(outDir, "concept-lab-voiceover-2m.mp3");
const ffmpegPath = join(
  root,
  ".tools",
  "remotion-media",
  "ffmpeg.exe",
);
const ffprobePath = join(
  root,
  ".tools",
  "remotion-media",
  "ffprobe.exe",
);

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
const key = process.env.OPENAI_API_KEY;
if (!key) {
  throw new Error("OPENAI_API_KEY missing from .env.local, .env, or environment");
}

const script = JSON.parse(await readFile(scriptPath, "utf8"));
await mkdir(outDir, { recursive: true });

const onlyFlag = process.argv.indexOf("--only");
const only =
  onlyFlag === -1 ? null : new Set(process.argv[onlyFlag + 1].split(","));
const skipExisting = process.argv.includes("--skip-existing");

for (const line of script.lines) {
  if (only && !only.has(line.id)) continue;

  const clipPath = join(outDir, `${line.id}.mp3`);
  if (!skipExisting) {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_TTS_MODEL || script.model,
        voice: script.voices[line.speaker],
        input: line.text,
        instructions: [
          line.direction,
          "Speak only the supplied dialogue. Never read performance directions aloud.",
          "Natural American English. This is an intimate cinematic classroom scene, not an advertisement.",
          "Avoid whispering, giggling, exaggerated breathing, announcer cadence, and theatrical melodrama.",
        ].join(" "),
        response_format: "mp3",
        speed: line.speed || 1,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `${line.id}: TTS ${response.status} ${await response.text()}`,
      );
    }

    await writeFile(clipPath, Buffer.from(await response.arrayBuffer()));
  }

  line.audio = `video/voiceover/${line.id}.mp3`;
  line.durationSeconds = Number((await durationOf(clipPath)).toFixed(3));
  console.log(
    `${line.id}: ${line.durationSeconds.toFixed(3)}s · ${script.voices[line.speaker]}`,
  );
}

const mixInputs = [
  "-y",
  "-f",
  "lavfi",
  "-i",
  `anullsrc=r=44100:cl=stereo:d=${script.durationSeconds}`,
];
for (const line of script.lines) {
  mixInputs.push("-i", join(outDir, `${line.id}.mp3`));
}

const filters = [];
for (const [index, line] of script.lines.entries()) {
  const delay = Math.round(line.startSeconds * 1000);
  filters.push(
    `[${index + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${delay}|${delay}[v${index}]`,
  );
}
const mixLabels = ["[0:a]", ...script.lines.map((_, index) => `[v${index}]`)].join(
  "",
);
filters.push(
  `${mixLabels}amix=inputs=${script.lines.length + 1}:duration=first:normalize=0,volume=0.95[out]`,
);

await run(ffmpegPath, [
  ...mixInputs,
  "-filter_complex",
  filters.join(";"),
  "-map",
  "[out]",
  "-t",
  String(script.durationSeconds),
  "-codec:a",
  "libmp3lame",
  "-b:a",
  "192k",
  finalPath,
]);

script.finalAudio = "video/voiceover/concept-lab-voiceover-2m.mp3";
await writeFile(scriptPath, `${JSON.stringify(script, null, 2)}\n`, "utf8");
console.log(`Mixed ${script.durationSeconds}s voiceover: ${finalPath}`);
