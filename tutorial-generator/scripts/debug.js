import { config } from "../config/tutorial.config.js";
import { launchBrowser, newContext, requireStorageState, tutorialOutputDir } from "../lib/browser.js";
import { loadTutorial } from "../lib/tutorial.js";
import { validateSelectors, captureError } from "../lib/validate.js";
import { resolveExecutableSteps } from "../lib/resolve.js";
import { generateSpeechForSteps } from "../lib/tts.js";
import { buildTimeline, saveTimeline } from "../lib/timeline.js";
import { runTutorialSynced, waitReady, waitDashboardPainted } from "../lib/actions.js";
import { log } from "../lib/log.js";

const id = process.argv.slice(2).find((a) => !a.startsWith("--")) || "01-primeiros-passos";
const { tutorial } = loadTutorial(id);
const outDir = tutorialOutputDir(tutorial.id);
requireStorageState();

log("TUTORIAL", `debug ${tutorial.id}`);
const browser = await launchBrowser({ headless: false, slowMo: config.slowMoDebugMs });
const context = await newContext(browser, { storageState: config.paths.storageState });
const page = await context.newPage();
try {
  await page.goto(tutorial.startUrl || "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitReady(page);
  await waitDashboardPainted(page);
  await validateSelectors(page, tutorial);
  const plan = await resolveExecutableSteps(page, tutorial);
  const speechPlan = await generateSpeechForSteps(plan, outDir, { force: false });
  const timeline = buildTimeline(speechPlan);
  saveTimeline(outDir, timeline, { phase: "debug" });
  await runTutorialSynced(page, tutorial, timeline, { debug: true, showCursor: true, skipInitialGoto: true });
  log("DONE", "debug OK");
} catch (err) {
  await captureError(page, outDir, { message: err.message, ...(err.tutorialStep || {}) });
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
