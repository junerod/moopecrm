/**
 * Pipeline completo C/D/E:
 * resolve → TTS → timeline → record → compose → QA
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "../config/tutorial.config.js";
import {
  launchBrowser,
  newContext,
  requireStorageState,
  tutorialOutputDir,
  ensureDirs,
} from "../lib/browser.js";
import { loadTutorial } from "../lib/tutorial.js";
import { validateSelectors, captureError } from "../lib/validate.js";
import { resolveExecutableSteps } from "../lib/resolve.js";
import { generateSpeechForSteps } from "../lib/tts.js";
import { buildTimeline, saveTimeline, alignTimelineToActual } from "../lib/timeline.js";
import { runTutorialSynced, waitReady, waitDashboardPainted, warmupTutorialRoutes, waitStartPainted } from "../lib/actions.js";
import { composeNarration, composeFinalMp4 } from "../lib/compose.js";
import { trimFromSec, probeVideo } from "../lib/video.js";
import { runQa, extractQaFrames } from "../lib/qa.js";
import { log } from "../lib/log.js";

function parseArgs(argv) {
  const args = argv.slice(2).filter((a) => a !== "--");
  const forceTts = args.includes("--force-tts");
  const id = args.find((a) => !a.startsWith("--")) || "01-primeiros-passos";
  return { id, forceTts };
}

/** Celular do locatário: grava em 390×844 e entrega 3× para ficar nítido no aparelho. */
function tutorialFrame(tutorial) {
  if (tutorial?.format !== "phone") return null;
  return { width: 390, height: 844, outWidth: 1170, outHeight: 2532 };
}

function applySecrets(tutorial) {
  for (const step of tutorial.steps || []) {
    if (!step.textEnv) continue;
    const value = String(process.env[step.textEnv] || "").trim();
    if (!value) throw new Error(`Roteiro exige ${step.textEnv} no ambiente (sem gravar a senha no JSON)`);
    step.text = value;
  }
}

export async function runGenerate(id, { forceTts = false, skipRecord = false, skipCompose = false } = {}) {
  const { tutorial } = loadTutorial(id);
  const outDir = tutorialOutputDir(tutorial.id);
  ensureDirs(outDir, path.join(outDir, "audio"), config.paths.ttsCache);

  applySecrets(tutorial);
  const frame = tutorialFrame(tutorial);
  const guest = tutorial.auth === "guest";
  if (!guest) requireStorageState();
  const viewport = frame ? { width: frame.width, height: frame.height } : null;

  log("TUTORIAL", tutorial.id);
  log("TUTORIAL", `provider=${config.tts.provider} voice=${config.tts.voice}`);
  log(
    "PREFLIGHT",
    "MUPE (MOOPE) · sem branco no goto · popup sem hold (closeDialog) · investidor em desktop"
  );
  if (frame) log("TUTORIAL", `tela de celular ${frame.width}x${frame.height} → ${frame.outWidth}x${frame.outHeight}`);

  const browser = await launchBrowser({ headless: true });

  // --- Resolve steps (sem vídeo) ---
  let plan;
  {
    const prep = await newContext(browser, {
      storageState: guest ? null : config.paths.storageState,
      viewport,
    });
    const p = await prep.newPage();
    try {
      await p.goto(tutorial.startUrl || "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
      await waitReady(p);
      await waitDashboardPainted(p).catch(() => {});
      await warmupTutorialRoutes(p, tutorial);
      await validateSelectors(p, tutorial);
      plan = await resolveExecutableSteps(p, tutorial);
    } finally {
      await prep.close();
    }
  }

  // --- TTS só dos válidos ---
  const speechPlan = await generateSpeechForSteps(plan, outDir, {
    force: forceTts,
    tts: tutorial.ttsInstructions ? { instructions: tutorial.ttsInstructions } : undefined,
  });
  const timeline = buildTimeline(speechPlan);
  saveTimeline(outDir, timeline, { forceTts });
  log("TIMELINE", `total ${timeline.totalSec}s · ${timeline.entries.length} steps`);

  // --- Compose áudio cedo (permite compose-only depois) ---
  const narration = await composeNarration(timeline, outDir);

  if (skipRecord) {
    await browser.close();
    return { outDir, timeline, narration };
  }

  // --- Record ---
  const videoTmp = path.join(config.paths.temp, `rec-${tutorial.id}-${Date.now()}`);
  ensureDirs(videoTmp);
  log("RECORD", "starting...");

  const context = await newContext(browser, {
    storageState: guest ? null : config.paths.storageState,
    recordVideoDir: videoTmp,
    viewport,
  });
  const page = await context.newPage();
  const videoStartedAt = Date.now();

  try {
    await warmupTutorialRoutes(page, tutorial);
    await waitStartPainted(page, tutorial);
    await page.waitForTimeout(250);

    const rec = await runTutorialSynced(page, tutorial, timeline, {
      debug: false,
      showCursor: true,
      skipInitialGoto: true,
    });

    const video = page.video();
    if (!video) throw new Error("Playwright não retornou video()");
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
    const vmeta = await probeVideo(rawPath);
    log("VIDEO", `raw ${vmeta?.width}x${vmeta?.height} · ${vmeta?.durationSec?.toFixed?.(1)}s`);

    const aligned = alignTimelineToActual(timeline, rec.actual || {});
    saveTimeline(outDir, aligned, { forceTts, actual: rec.actual || {} });
    const alignedNarration = await composeNarration(aligned, outDir);

    if (skipCompose) return { outDir, timeline: aligned, narration: alignedNarration, rawPath };

    // --- Compose MP4 ---
    const finalMp4 = path.join(outDir, "final.mp4");
    const outFrame = frame ? { width: frame.outWidth, height: frame.outHeight } : null;
    await composeFinalMp4(rawPath, alignedNarration.path, finalMp4, aligned.totalMs, outFrame);

    const qa = await runQa(outDir, aligned, outFrame);
    await extractQaFrames(finalMp4, outDir, aligned);

    log("DONE", finalMp4);
    return { outDir, timeline: aligned, narration: alignedNarration, rawPath, finalMp4, qa };
  } catch (err) {
    const meta = err.tutorialStep || {};
    try {
      await captureError(page, outDir, { message: err.message, ...meta, url: page.url() });
    } catch {
      /* ignore */
    }
    try {
      await page.close();
      await context.close();
      await browser.close();
    } catch {
      /* ignore */
    }
    throw err;
  }
}

async function main() {
  const { id, forceTts } = parseArgs(process.argv);
  try {
    const result = await runGenerate(id, { forceTts });
    if (result.qa && !result.qa.ok) {
      const blank = result.qa.checks?.noBlankScreen === false;
      console.error("[QA] falhou — veja qa.json");
      if (blank) {
        console.error("[QA] tela branca/preta no vídeo — recusar entrega");
        process.exitCode = 1;
      }
    }
  } catch (err) {
    console.error("\n[ERROR]", err.message || err);
    process.exitCode = 1;
  }
}

main();

export { parseArgs };
