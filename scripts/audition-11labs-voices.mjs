// Renders one representative line per role across candidate ElevenLabs voices,
// so the cast can be picked by ear.
//
//   node scripts/audition-11labs-voices.mjs
//
// Output: public/video/film-v2-voiceover-11labs/auditions/<role>-<voice>.mp3
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const outDir = join(
  root,
  "public",
  "video",
  "film-v2-voiceover-11labs",
  "auditions",
);

const MODEL = "eleven_v3";

const ROLES = {
  teacher: {
    // recap-a — the line that has to sound like Ms. Smith.
    text: "[bright, warm] Learning rate — how big a step the model dares to take. [reassuring] …Here, I'll catch you up. [leaning in, conspiratorial] Words stop helping right about here. …Let me show you.",
    candidates: [
      ["Matilda", "XrExE9yKIg1WjnnlVkGX"],
      ["Bella", "hpp4J3VqNfWAUOO0d1Us"],
      ["Alice", "Xb7hH8MSUJpSbSDYk0k2"],
      ["Sarah", "EXAVITQu4vr4xnSDxMaL"],
      ["Jessica", "cgSgspJ2msm6clMCkdW9"],
    ],
  },
  student: {
    // break-try + break-oops — young Sam breaking the sim.
    text: "[quietly, absorbed] Okay... point one eight... point two two— [startled] Oh— [quietly, deflating] no. [groggy] Wait... where were we?",
    candidates: [
      ["Will", "bIHbv24MWmeRgasZH58o"],
      ["Liam", "TX3LPaxmHKxFdv7VOQHJ"],
      ["Charlie", "IKne3meq5aSn9XLyUdCD"],
      ["Harry", "SOYHLrjzK2X1ezoPC6cr"],
    ],
  },
  narrator: {
    // outro-vision — older Sam making a quiet promise.
    text: "[quiet, sincere] Ms. Smith. A teacher who stops for you. …And for the classrooms in China's remote mountains that never had one — [warmly, a promise] we're bringing a teacher there.",
    candidates: [
      ["Brian", "nPczCjzI2devNBz1zQrb"],
      ["Eric", "cjVigY5qzO86Huf0OWal"],
      ["Chris", "iP95p4xoKVk53GoZ742B"],
      ["George", "JBFqnCBsd6RMkjVDRZzb"],
      ["Bill", "pqHfZKP75CvOlQylNhV4"],
    ],
  },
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
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) throw new Error("ELEVENLABS_API_KEY missing");
await mkdir(outDir, { recursive: true });

for (const [role, { text, candidates }] of Object.entries(ROLES)) {
  for (const [name, voiceId] of candidates) {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          model_id: MODEL,
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            use_speaker_boost: true,
          },
        }),
      },
    );
    if (!response.ok) {
      console.log(`${role}/${name}: ${response.status} ${await response.text()}`);
      continue;
    }
    const path = join(outDir, `${role}-${name}.mp3`);
    await writeFile(path, Buffer.from(await response.arrayBuffer()));
    console.log(`${role}/${name} -> ${path}`);
  }
}
