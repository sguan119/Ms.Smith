import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EVAL_CASES, GARDEN_PATH_TURNS } from "./actor-residual-eval.mjs";

const here = dirname(fileURLToPath(import.meta.url));

async function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    try {
      const raw = await readFile(join(here, name), "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
        if (!match || process.env[match[1]]) continue;
        let value = match[2].trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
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

const fixtures = new Map();
fixtures.set("math_prelude", "Please explain the update multiplier here first.");
for (const testCase of Object.values(EVAL_CASES)) {
  if (testCase.audioFixture && testCase.transcript) fixtures.set(testCase.audioFixture, testCase.transcript);
}
for (const turn of GARDEN_PATH_TURNS) fixtures.set(turn.audioFixture, turn.transcript);

const outDir = join(here, "fixtures", "actor-residual");
await mkdir(outDir, { recursive: true });
const manifest = {};

for (const [id, text] of fixtures) {
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
      voice: process.env.OPENAI_STUDENT_VOICE || "coral",
      input: text,
      instructions: "Speak naturally in English like a real student, at a normal pace, without adding anything beyond the provided text.",
      response_format: "pcm",
    }),
  });
  if (!response.ok) throw new Error(`${id}: TTS ${response.status} ${await response.text()}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const file = `${id}.pcm`;
  await writeFile(join(outDir, file), bytes);
  manifest[id] = { file, text, format: "pcm_s16le", sampleRate: 24000, bytes: bytes.length };
  console.log(`${id}: ${bytes.length} bytes`);
}

await writeFile(join(outDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`wrote ${fixtures.size} fixed audio fixtures to ${outDir}`);
