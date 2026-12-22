import fs from "node:fs";
import path from "node:path";
import { loadTutorial } from "../lib/tutorial.js";
import { tutorialOutputDir } from "../lib/browser.js";
import { composeNarration, composeFinalMp4 } from "../lib/compose.js";
import { runQa, extractQaFrames } from "../lib/qa.js";
import { log } from "../lib/log.js";

const id = process.argv.slice(2).find((a) => !a.startsWith("--")) || "01-primeiros-passos";
const { tutorial } = loadTutorial(id);
const outDir = tutorialOutputDir(tutorial.id);
const timeline = JSON.parse(fs.readFileSync(path.join(outDir, "timeline.json"), "utf8"));
const raw = path.join(outDir, "raw-video.webm");
if (!fs.existsSync(raw)) {
  console.error("Falta raw-video.webm — rode tutorial:record");
  process.exit(1);
}

let narrationPath = path.join(outDir, "narration.mp3");
if (!fs.existsSync(narrationPath)) {
  const n = await composeNarration(timeline, outDir);
  narrationPath = n.path;
}

const finalMp4 = path.join(outDir, "final.mp4");
await composeFinalMp4(raw, narrationPath, finalMp4, timeline.totalMs);
const qa = await runQa(outDir, timeline);
await extractQaFrames(finalMp4, outDir, timeline);
log("DONE", finalMp4);
if (!qa.ok) process.exitCode = 2;
