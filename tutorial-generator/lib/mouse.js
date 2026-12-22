import { moveRecordingCursor } from "./cursor.js";

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export async function smoothMoveTo(page, x, y, { steps = 18, durationMs = 280 } = {}) {
  const mouse = page.mouse;
  const pos = await page.evaluate(() => ({
    x: window.__moopeTutorialMouseX || 48,
    y: window.__moopeTutorialMouseY || 48,
  }));
  const n = Math.max(6, steps);
  for (let i = 1; i <= n; i++) {
    const t = easeInOutCubic(i / n);
    const nx = pos.x + (x - pos.x) * t;
    const ny = pos.y + (y - pos.y) * t;
    await mouse.move(nx, ny);
    await moveRecordingCursor(page, nx, ny).catch(() => {});
    await page.waitForTimeout(Math.max(3, Math.floor(durationMs / n)));
  }
}

export async function smoothMoveToLocator(page, locator, opts) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Elemento sem boundingBox (não visível?)");
  const x = box.x + box.width / 2;
  const y = box.y + Math.min(box.height / 2, 22);
  await smoothMoveTo(page, x, y, opts);
  return { x, y, box };
}

export async function smoothScrollBy(page, deltaY, { steps = 8 } = {}) {
  const n = Math.max(3, steps);
  const chunk = deltaY / n;
  for (let i = 0; i < n; i++) {
    await page.mouse.wheel(0, chunk);
    await page.waitForTimeout(28);
  }
}

export async function smoothScrollIntoView(page, locator) {
  try {
    await locator.waitFor({ state: "attached", timeout: 20000 });
    await locator.scrollIntoViewIfNeeded({ timeout: 10000 }).catch(() => {});
    await locator.evaluate((el) => {
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    }).catch(() => {});
    await page.waitForTimeout(280);
  } catch (err) {
    // fallback: não trava a gravação se o scroll falhar
    await page.waitForTimeout(120);
  }
}
