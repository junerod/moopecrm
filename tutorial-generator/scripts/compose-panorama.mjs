/**
 * Monta o tutorial do panorama a partir de telas já gravadas.
 * Voz: gpt-4o-mini-tts, coral, speed 1. Não grava de novo o browser.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { generateSpeech } from "../lib/tts.js";
import { CLOSING_TTS_INSTRUCTIONS } from "../lib/script-rules.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const tutorial = JSON.parse(
  fs.readFileSync(path.join(root, "tutorials/02-panorama-chatgpt.json"), "utf8"),
);
const outDir = path.join(root, "output", tutorial.id);
const framesDir = path.join(outDir, "frames");
const clipsDir = path.join(outDir, "clips");
fs.mkdirSync(clipsDir, { recursive: true });

const INSTRUCTIONS = tutorial.ttsInstructions;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(err.slice(-1500)))));
    p.on("error", reject);
  });
}

const frames = fs
  .readdirSync(framesDir)
  .filter((f) => f.endsWith(".png"))
  .sort();
if (frames.length !== tutorial.steps.length) {
  throw new Error(`frames ${frames.length} != steps ${tutorial.steps.length}`);
}

const manifest = [];
for (let i = 0; i < tutorial.steps.length; i++) {
  const step = tutorial.steps[i];
  const speech = await generateSpeech(step.narration, {
    index: i + 1,
    outDir,
    tts: {
      instructions: step.closing
        ? `${INSTRUCTIONS} ${CLOSING_TTS_INSTRUCTIONS}`
        : INSTRUCTIONS,
      voice: "coral",
      openaiModel: "gpt-4o-mini-tts",
      speed: 1,
      provider: "openai",
    },
  });
  const audio = speech.path;
  const dur = (speech.durationMs / 1000 + 0.45).toFixed(3);
  const clip = path.join(clipsDir, `${String(i + 1).padStart(3, "0")}.mp4`);
  const frame = path.join(framesDir, frames[i]);
  await run("ffmpeg", [
    "-y",
    "-loop",
    "1",
    "-framerate",
    "30",
    "-i",
    frame,
    "-i",
    audio,
    "-filter_complex",
    "[1:a]apad=pad_dur=0.45[a]",
    "-map",
    "0:v",
    "-map",
    "[a]",
    "-t",
    dur,
    "-r",
    "30",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-shortest",
    clip,
  ]);
  manifest.push({ i: i + 1, dur, narration: step.narration, frame: frames[i] });
  console.log("clip", i + 1, dur);
}

const list = path.join(clipsDir, "list.txt");
fs.writeFileSync(
  list,
  manifest.map((m) => `file '${path.join(clipsDir, String(m.i).padStart(3, "0") + ".mp4")}'`).join("\n") + "\n",
);
const finalMp4 = path.join(outDir, "final.mp4");
await run("ffmpeg", [
  "-y",
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  list,
  "-c",
  "copy",
  finalMp4,
]);
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log("final", finalMp4);
