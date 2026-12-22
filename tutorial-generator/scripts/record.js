import fs from "node:fs";
import path from "node:path";
import { config } from "../config/tutorial.config.js";
import { launchBrowser, newContext, requireStorageState, tutorialOutputDir, ensureDirs } from "../lib/browser.js";
import { loadTutorial } from "../lib/tutorial.js";
import { runTutorialSynced, warmupTutorialRoutes, waitStartPainted } from "../lib/actions.js";
import { trimFromSec, probeVideo } from "../lib/video.js";
import { captureError } from "../lib/validate.js";
import { log } from "../lib/log.js";

const id = process.argv.slice(2).find((a) => !a.startsWith("--")) || "01-primeiros-passos";
const { tutorial } = loadTutorial(id);
const outDir = tutorialOutputDir(tutorial.id);
const timelinePath = path.join(outDir, "timeline.json");
if (!fs.existsSync(timelinePath)) {
  console.error("Rode antes: npm run tutorial:tts --", id);
  process.exit(1);
}
const timeline = JSON.parse(fs.readFileSync(timelinePath, "utf8"));
requireStorageState();

const videoTmp = path.join(config.paths.temp, `rec-${tutorial.id}-${Date.now()}`);
ensureDirs(videoTmp);
log("RECORD", "starting...");

const browser = await launchBrowser({ headless: true });
const context = await newContext(browser, {
  storageState: config.paths.storageState,
  recordVideoDir: videoTmp,
});
const page = await context.newPage();
const videoStartedAt = Date.now();
try {
  await warmupTutorialRoutes(page, tutorial);
  await waitStartPainted(page, tutorial);
  const rec = await runTutorialSynced(page, tutorial, timeline, { showCursor: true, skipInitialGoto: true });
  const video = page.video();
  await page.close();
  const rawPath = path.join(outDir, "raw-video.webm");
  await video.saveAs(rawPath);
  await context.close();
  await browser.close();
  try {
    fs.rmSync(videoTmp, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
  const cutSec = Math.max(0, (rec.t0 - videoStartedAt) / 1000);
  await trimFromSec(rawPath, cutSec);
  const meta = await probeVideo(rawPath);
  log("DONE", rawPath);
  log("VIDEO", `${meta?.durationSec?.toFixed?.(1)}s`);
} catch (err) {
  await captureError(page, outDir, { message: err.message, ...(err.tutorialStep || {}) });
  console.error(err.message);
  process.exit(1);
}
