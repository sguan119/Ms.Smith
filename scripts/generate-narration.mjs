// Voices every beat in remotion/narration.json, one mp3 per line, and writes the
// resulting `audio` path back into that file. One clip per line is what keeps
// captions locked to speech without hand-authoring a timeline.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const scriptPath = join(root, "remotion", "narration.json");
const outDir = join(root, "public", "video", "narration");

// Keyed by beat.scene, so the whole intro is one voice: the teacher's.
const TEACHER = process.env.OPENAI_TEACHER_VOICE || "sage";

const VOICES = {
  greeting: TEACHER,
  podium: TEACHER,
  board: TEACHER,
};

const DIRECTION = {
  greeting:
    "Read as a warm, confident teacher greeting one student. Unhurried, curious, never salesy.",
  podium:
    "Read as a teacher stepping up to the board. Calm, a small smile in the voice.",
  board:
    "Read as a teacher explaining how they work, while writing. Steady and matter-of-fact.",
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

await loadEnv();
const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error("OPENAI_API_KEY missing");

const script = JSON.parse(await readFile(scriptPath, "utf8"));
await mkdir(outDir, { recursive: true });

// Pass `--only greeting,podium` to re-voice specific lines without spending
// tokens on the rest.
const onlyFlag = process.argv.indexOf("--only");
const only =
  onlyFlag === -1 ? null : new Set(process.argv[onlyFlag + 1].split(","));

for (const beat of script.beats) {
  if (only && !only.has(beat.id)) continue;
  const voice = VOICES[beat.scene];
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
      voice,
      input: beat.text,
      instructions: DIRECTION[beat.scene],
      response_format: "mp3",
    }),
  });
  if (!response.ok) {
    throw new Error(`${beat.id}: TTS ${response.status} ${await response.text()}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(join(outDir, `${beat.id}.mp3`), bytes);
  beat.audio = `video/narration/${beat.id}.mp3`;
  console.log(`${beat.id}: ${bytes.length} bytes · ${voice}`);
}

await writeFile(scriptPath, `${JSON.stringify(script, null, 2)}\n`, "utf8");
console.log(`voiced ${only ? only.size : script.beats.length} lines into ${outDir}`);
