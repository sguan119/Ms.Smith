import { access, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The film opens inside Sam's head, so Ms. Smith's first call has to sound like it is
// heard through sleep: low-passed and a little quieter. The film crossfades from
// this version to the clean one as his eyes open (see sound.ts), which needs
// both files to exist.
//
// Remotion's bundled ffmpeg is a minimal build with no `lowpass`, so this uses a
// full ffmpeg from PATH. Run it after `npm run voiceover:film-v2` regenerates
// wake-call.mp3.

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const dir = join(root, "public", "video", "film-v2-voiceover");
const source = join(dir, "wake-call.mp3");
const target = join(dir, "wake-call-muffled.mp3");

const run = (binary, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(binary, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`${binary} exited ${code}\n${stderr}`)),
    );
  });

await access(source).catch(() => {
  throw new Error(
    `missing ${source} — run \`npm run voiceover:film-v2\` first`,
  );
});
await mkdir(dir, { recursive: true });

try {
  await run("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    source,
    "-af",
    "lowpass=f=600,volume=0.85",
    "-codec:a",
    "libmp3lame",
    "-b:a",
    "192k",
    target,
  ]);
} catch (error) {
  throw new Error(
    `ffmpeg with the lowpass filter is required and must be on PATH — the copy in .tools/remotion-media is a minimal build without it.\n${error.message}`,
  );
}

console.log(`muffled: ${target}`);
