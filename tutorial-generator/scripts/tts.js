import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../config/tutorial.config.js";
import { launchBrowser, newContext, requireStorageState, tutorialOutputDir, ensureDirs } from "../lib/browser.js";
import { loadTutorial } from "../lib/tutorial.js";
import { validateSelectors } from "../lib/validate.js";
import { resolveExecutableSteps } from "../lib/resolve.js";
import { generateSpeechForSteps } from "../lib/tts.js";
import { buildTimeline, saveTimeline } from "../lib/timeline.js";
import { composeNarration } from "../lib/compose.js";
import { waitReady, waitDashboardPainted } from "../lib/actions.js";
import { log } from "../lib/log.js";

const force = process.argv.includes("--force-tts");
const id = process.argv.slice(2).find((a) => !a.startsWith("--")) || "01-primeiros-passos";

const { tutorial } = loadTutorial(id);
const outDir = tutorialOutputDir(tutorial.id);
ensureDirs(outDir, path.join(outDir, "audio"), config.paths.ttsCache);
requireStorageState();

log("TUTORIAL", `TTS ${tutorial.id}`);
const browser = await launchBrowser({ headless: true });
const ctx = await newContext(browser, { storageState: config.paths.storageState });
const page = await ctx.newPage();
await page.goto(tutorial.startUrl || "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
await waitReady(page);
await waitDashboardPainted(page);
await validateSelectors(page, tutorial);
const plan = await resolveExecutableSteps(page, tutorial);
await browser.close();

const speechPlan = await generateSpeechForSteps(plan, outDir, { force });
const timeline = buildTimeline(speechPlan);
saveTimeline(outDir, timeline, { phase: "tts-only" });
await composeNarration(timeline, outDir);
log("DONE", `timeline ${timeline.totalSec}s`);
