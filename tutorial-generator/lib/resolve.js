import { isOptionalStep } from "./tutorial.js";
import { waitReady } from "./actions.js";
import { log } from "./log.js";

async function prepGoto(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await waitReady(page, { timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(250);
}

/**
 * Resolve quais steps serão executados ANTES do TTS.
 * Segue gotos; clicks com href navegam por URL (sem travar no menu).
 */
export async function resolveExecutableSteps(page, tutorial) {
  const plan = [];
  for (let i = 0; i < tutorial.steps.length; i++) {
    const step = tutorial.steps[i];
    const label = step.label || step.action || `step-${i + 1}`;
    const action = String(step.action || "").trim();
    let skipped = false;
    let reason = null;

    if (action === "goto" && step.url) {
      await prepGoto(page, step.url);
    } else if (
      action === "setViewport" ||
      action === "rememberInput" ||
      action === "gotoFromInput" ||
      action === "gotoRemembered" ||
      action === "waitOverlayGone" ||
      action === "closeDialog" ||
      action === "eval" ||
      action === "wait" ||
      action === "pin" ||
      action === "phoneFrame" ||
      action === "pdfCapture" ||
      action === "showPdf" ||
      action === "closePdf"
    ) {
      // resolve não cria fluxo nem abre link público
    } else if ((action === "type" || action === "fill") && step.selector) {
      const loc = page.locator(step.selector).first();
      if ((await loc.count()) > 0) {
        await loc.fill(String(step.text ?? step.value ?? "")).catch(() => {});
        await page.waitForTimeout(350);
      }
    } else if (action === "click" && step.selector) {
      const m = String(step.selector).match(/href=['"]([^'"]+)['"]/);
      if (m?.[1]) {
        await prepGoto(page, m[1]);
      } else if (step.url) {
        await prepGoto(page, step.url);
        if (step.waitFor) {
          await page.locator(step.waitFor).first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
        }
      } else if ((step.expectNav || step.holdNav || step.advance) && step.prepClick !== false) {
        const loc = page.locator(step.selector).first();
        if ((await loc.count()) > 0) {
          await loc.click({ timeout: 8000, force: true }).catch(() => {});
          await page.waitForTimeout(600);
          await waitReady(page, { timeout: 25000 }).catch(() => {});
          if (step.waitFor) {
            await page.locator(step.waitFor).first().waitFor({ state: "visible", timeout: 12000 }).catch(() => {});
          }
        }
      }
    }

    if (step.selector && isOptionalStep(step)) {
      const count = await page.locator(step.selector).count();
      if (count < 1) {
        skipped = true;
        reason = "ifExists — seletor ausente";
      }
    }

    if (skipped) {
      log("VALIDATE", `STEP ${String(i + 1).padStart(2, "0")} skip: ${label} (${reason})`);
    }

    plan.push({
      stepIndex: i + 1,
      label,
      step,
      skipped,
      skipReason: reason,
    });
  }

  const start = tutorial.startUrl || "/dashboard";
  await prepGoto(page, start);

  const executable = plan.filter((p) => !p.skipped).length;
  log("VALIDATE", `${tutorial.steps.length} steps · ${executable} executáveis · ${plan.length - executable} skipped`);
  return plan;
}
