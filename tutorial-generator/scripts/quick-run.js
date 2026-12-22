// Roda um trecho do tutorial rápido (sem TTS), com o mesmo executor da gravação.
// Uso: node scripts/quick-run.js <id> <deLabel> <ateLabel> [startUrl]
import { config } from "../config/tutorial.config.js";
import { launchBrowser, newContext } from "../lib/browser.js";
import { loadTutorial } from "../lib/tutorial.js";
import { runTutorialSynced, waitReady } from "../lib/actions.js";

const [id, de, ate, startUrl] = process.argv.slice(2);
const { tutorial } = loadTutorial(id);
const all = tutorial.steps;
const i0 = Math.max(0, all.findIndex((s) => s.label === de));
const i1 = ate ? all.findIndex((s) => s.label === ate) : all.length - 1;
const steps = all.slice(i0, i1 + 1);
const browser = await launchBrowser({ headless: true });
const ctx = await newContext(browser, { storageState: config.paths.storageState });
const page = await ctx.newPage();
await page.goto(startUrl || tutorial.startUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
await waitReady(page);
await page.waitForTimeout(2500);
let cursor = 0;
const entries = steps.map((s, k) => {
  const dur = s.narration ? Number(process.env.QR_FALA_MS || 400) : 0;
  const e = { index: k + 1, startMs: cursor, endMs: cursor + dur + 300, prePauseMs: 0, postPauseMs: 300, audioDurationMs: dur, totalDurationMs: dur + 300 };
  cursor += dur + 300;
  return e;
});
try {
  await runTutorialSynced(page, { ...tutorial, steps }, { entries, totalSec: cursor / 1000 }, { debug: false, showCursor: process.env.QR_CURSOR === "1", skipInitialGoto: true });
  await page.screenshot({ path: "/tmp/quick-run-ok.png" });
  console.log("OK", steps.length, "steps");
} catch (err) {
  await page.screenshot({ path: "/tmp/quick-run-erro.png" }).catch(() => {});
  const dlg = await page.locator("[role='alertdialog'], [role='dialog']").allInnerTexts().catch(() => []);
  console.log("ERRO", err.message.split("\n")[0], err.tutorialStep?.label || "");
  console.log("dialogs", JSON.stringify(dlg).slice(0, 600));
  process.exitCode = 1;
} finally {
  await browser.close();
}
