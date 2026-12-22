const ATTR = "data-tutorial-highlight";
const PULSE_ATTR = "data-tutorial-pulse";
/** Janela fixa (diálogo) não pode virar position: relative — sai do lugar e some atrás do fundo. */
const KEEP_POS_ATTR = "data-tutorial-keep-pos";

export async function injectHighlightStyles(page) {
  await page.addStyleTag({
    content: `
      [${ATTR}="1"] {
        outline: 3px solid rgba(37, 99, 235, 0.92) !important;
        outline-offset: 5px !important;
        box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.18) !important;
        border-radius: 10px !important;
        transition: outline 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease !important;
      }
      [${ATTR}="1"]:not([${KEEP_POS_ATTR}]) {
        position: relative !important;
        z-index: 6 !important;
      }
      button[${ATTR}="1"],
      a[${ATTR}="1"],
      li[${ATTR}="1"] {
        background-color: rgba(37, 99, 235, 0.10) !important;
      }
      @keyframes moope-tutorial-pulse {
        0% { box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.18); }
        50% { box-shadow: 0 0 0 10px rgba(37, 99, 235, 0.32); outline-color: rgba(29, 78, 216, 1); }
        100% { box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.18); }
      }
      [${PULSE_ATTR}="1"] {
        animation: moope-tutorial-pulse 0.55s ease-in-out 2 !important;
      }
      [data-radix-dialog-overlay] {
        background: rgba(15, 18, 24, 0.38) !important;
      }
    `,
  });
}

export async function ensureHighlightStyles(page) {
  await injectHighlightStyles(page);
}

async function evalStable(page, fn, arg) {
  try {
    return await page.evaluate(fn, arg);
  } catch (e) {
    if (!/context was destroyed|Execution context|navigation/i.test(String(e?.message || e))) throw e;
    await page.waitForLoadState("domcontentloaded", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    return await page.evaluate(fn, arg);
  }
}

export async function highlightElement(page, locator, { pulse = false } = {}) {
  await clearHighlight(page);
  const arg = { attr: ATTR, pulseAttr: PULSE_ATTR, keepPosAttr: KEEP_POS_ATTR, pulse };
  const run = (el, { attr, pulseAttr, keepPosAttr, pulse: p }) => {
    const pos = window.getComputedStyle(el).position;
    if (pos === "fixed" || pos === "absolute" || pos === "sticky") el.setAttribute(keepPosAttr, "1");
    el.setAttribute(attr, "1");
    if (p) {
      el.setAttribute(pulseAttr, "1");
      setTimeout(() => el.removeAttribute(pulseAttr), 1200);
    }
  };
  try {
    await locator.evaluate(run, arg);
  } catch (e) {
    if (!/context was destroyed|Execution context|navigation/i.test(String(e?.message || e))) throw e;
    await page.waitForLoadState("domcontentloaded", { timeout: 15000 }).catch(() => {});
    await locator.waitFor({ state: "visible", timeout: 15000 });
    await locator.evaluate(run, arg);
  }
}

export async function clearHighlight(page) {
  await evalStable(page, 
    ({ attr, pulseAttr, keepPosAttr }) => {
      document.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr));
      document.querySelectorAll(`[${pulseAttr}]`).forEach((el) => el.removeAttribute(pulseAttr));
      document.querySelectorAll(`[${keepPosAttr}]`).forEach((el) => el.removeAttribute(keepPosAttr));
    },
    { attr: ATTR, pulseAttr: PULSE_ATTR, keepPosAttr: KEEP_POS_ATTR }
  );
}

export async function applyMask(page, selectors = []) {
  if (!selectors?.length) return;
  await page.evaluate((sels) => {
    for (const sel of sels) {
      document.querySelectorAll(sel).forEach((el) => {
        el.style.filter = "blur(16px)";
        el.setAttribute("data-tutorial-masked", "1");
      });
    }
  }, selectors);
}
