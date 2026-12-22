import { config } from "../config/tutorial.config.js";
import { launchBrowser, newContext, requireStorageState, tutorialOutputDir } from "../lib/browser.js";
import { loadTutorial } from "../lib/tutorial.js";
import { validateSelectors } from "../lib/validate.js";
import { log } from "../lib/log.js";

function parseId(argv) {
  return argv.slice(2).filter((a) => a !== "--")[0] || "01-primeiros-passos";
}

async function main() {
  const id = parseId(process.argv);
  const { tutorial } = loadTutorial(id);
  tutorialOutputDir(tutorial.id);
  const storageState = requireStorageState();

  log("TUTORIAL", `validando ${tutorial.id}`);
  const browser = await launchBrowser({ headless: true });
  const context = await newContext(browser, { storageState });
  const page = await context.newPage();
  await page.goto(tutorial.startUrl || "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(2000);
  await validateSelectors(page, tutorial);
  await browser.close();
  log("DONE", "validação OK");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
