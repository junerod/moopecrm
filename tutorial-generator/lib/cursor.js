/** Cursor visual — somente Playwright. */

const CURSOR_ID = "moope-tutorial-cursor";

export async function injectRecordingCursor(page) {
  await page.addStyleTag({
    content: `
      #${CURSOR_ID} {
        position: fixed !important;
        left: 0 !important;
        top: 0 !important;
        width: 26px !important;
        height: 26px !important;
        margin: 0 !important;
        border-radius: 50% !important;
        background: radial-gradient(circle at 35% 35%, #93c5fd 0%, #2563eb 55%, #1d4ed8 100%) !important;
        border: 3px solid #ffffff !important;
        box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.55), 0 6px 14px rgba(0,0,0,0.35) !important;
        pointer-events: none !important;
        z-index: 2147483647 !important;
        transform: translate(-9999px, -9999px) !important;
        transition: transform 28ms linear !important;
      }
      #${CURSOR_ID}::after {
        content: "";
        position: absolute;
        left: 50%;
        top: 50%;
        width: 6px;
        height: 6px;
        margin: -3px 0 0 -3px;
        border-radius: 50%;
        background: #fff;
      }
      #${CURSOR_ID}[data-click="1"] {
        background: radial-gradient(circle at 35% 35%, #fca5a5 0%, #dc2626 60%, #b91c1c 100%) !important;
        box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.45), 0 6px 14px rgba(0,0,0,0.35) !important;
      }
    `,
  });

  await page.evaluate((id) => {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      (document.body || document.documentElement).appendChild(el);
    }
    window.__moopeTutorialCursor = el;
  }, CURSOR_ID);
}

export async function ensureRecordingCursor(page) {
  const exists = await page.evaluate((id) => !!document.getElementById(id), CURSOR_ID);
  if (!exists) await injectRecordingCursor(page);
}

export async function moveRecordingCursor(page, x, y) {
  await ensureRecordingCursor(page);
  await page.evaluate(
    ({ id, x, y }) => {
      const el = document.getElementById(id);
      if (el) el.style.transform = `translate(${x - 13}px, ${y - 13}px)`;
      window.__moopeTutorialMouseX = x;
      window.__moopeTutorialMouseY = y;
    },
    { id: CURSOR_ID, x, y }
  );
}

export async function flashClickCursor(page) {
  await page.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute("data-click", "1");
    setTimeout(() => el.removeAttribute("data-click"), 160);
  }, CURSOR_ID);
}
