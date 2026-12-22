import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clearHighlight, highlightElement, injectHighlightStyles, ensureHighlightStyles, applyMask } from "./highlight.js";
import { injectRecordingCursor, flashClickCursor, ensureRecordingCursor } from "./cursor.js";
import { smoothMoveToLocator, smoothScrollBy, smoothScrollIntoView } from "./mouse.js";
import { collectTutorialUrls, isSilentChainStep, isDialogSelector } from "./script-rules.js";
import { stepLog, log } from "./log.js";

const PDFJS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../frontend/node_modules/pdfjs-dist/build"
);
let pdfJsSource = "";
let pdfWorkerSource = "";

let rememberedUrl = "";

export async function waitReady(page, { timeout = 120000 } = {}) {
  await page.waitForFunction(
    () => {
      const t = (document.body?.innerText || "").trim();
      if (/Carregando permissões/i.test(t)) return false;
      if (/Entrar no Sistema/i.test(t) && /Login ou Email/i.test(t)) return false;
      if (document.querySelector("#email") && document.querySelector("#password") && /\bEntrar\b/.test(t)) return false;
      return t.length > 40;
    },
    null,
    { timeout }
  );
}

export async function waitDashboardPainted(page) {
  await page.waitForSelector("[data-tutorial='dashboard'], [data-tutorial='dashboard-header']", {
    timeout: 60000,
  });
  await page.waitForFunction(
    () => {
      const el =
        document.querySelector("[data-tutorial='dashboard']") ||
        document.querySelector("[data-tutorial='dashboard-header']");
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const t = (document.body?.innerText || "").trim();
      return r.height > 80 && t.length > 80 && !/Entrar no Sistema/i.test(t);
    },
    null,
    { timeout: 60000 }
  );
  await page.waitForTimeout(500);
}

/** Topo real da página — KPIs do investidor usam flex order; scrollIntoView ia para o DOM (veículos). */
export async function scrollWindowTop(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(180);
}

/**
 * Cola o que a voz descreve na viewport.
 * hero/kpis = scroll 0. center = cartão no meio (maio). start = âncora no topo.
 * Nunca espera 8s (isso atrasa o vídeo e a fala foge).
 */
export async function pinSectionTop(page, selector, { align = "start" } = {}) {
  if (!selector) return;
  const sel = String(selector);
  if (/view-inv-hero|view-inv-kpis|view-loc-hero|view-loc-home|ger-loc-hero|gestao-loc-hero|iot-dash-hero|iot-dash-kpis/i.test(sel)) {
    await scrollWindowTop(page);
    return;
  }
  if (/view-inv-demo-detail|view-inv-nav|view-loc-home/i.test(sel)) return;

  await page.evaluate(
    ({ sel, align }) => {
      const el = document.querySelector(sel);
      if (!el) return;
      const overflowParent = el.closest("[class*='overflow-y-auto'], [class*='overflow-auto']");
      const block = align === "center" ? "center" : "start";
      el.scrollIntoView({ behavior: "instant", block, inline: "nearest" });
      if (!overflowParent && align !== "center") {
        const y = el.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, Math.max(0, y - 16));
      }
    },
    { sel, align }
  );
  await page
    .waitForFunction(
      (s) => {
        const el = document.querySelector(s);
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        return r.height > 8 && r.top < vh * 0.72 && r.bottom > 80;
      },
      sel,
      { timeout: 1500 }
    )
    .catch(() => {});
  await page.waitForTimeout(160);
}

function shouldPinStart(step) {
  if (step?.noScroll === true) return false;
  if (step?.pin === "start" || step?.pin === "center") return true;
  const sel = String(step?.selector || step?.waitFor || "");
  if (/view-inv-home|view-inv-demo-detail|fechamentos|view-loc-home/i.test(sel)) return false;
  return /secao-|painel-|view-inv-hero|view-inv-kpis|view-inv-card|investidor-secao|investidor-painel/i.test(sel);
}

/** Rolagem suave ainda em curso: o clique cairia na posição antiga (ex.: opção no meio de lista longa). */
async function waitBoxStable(page, loc, { tries = 15, gapMs = 80 } = {}) {
  let prev = null;
  for (let i = 0; i < tries; i++) {
    const box = await loc.boundingBox().catch(() => null);
    if (box && prev && Math.abs(box.x - prev.x) < 1 && Math.abs(box.y - prev.y) < 1) return;
    prev = box;
    await page.waitForTimeout(gapMs);
  }
}

/** Playwright :has-text não existe no querySelector do navegador. */
function selectorNeedsLocator(selector) {
  return /:(?:has-text|text|text-is|text-matches)\(|>>/.test(String(selector || ""));
}

/** Destino visível e com tamanho — não basta existir no DOM. */
export async function waitDestPainted(page, selector, { timeout = 25000 } = {}) {
  if (!selector) {
    await waitReady(page, { timeout });
    return;
  }
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout });
  if (selectorNeedsLocator(selector)) {
    await page.waitForTimeout(200);
    return;
  }
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return false;
      const st = window.getComputedStyle(el);
      if (st.visibility === "hidden" || st.display === "none" || Number(st.opacity) === 0) return false;
      const pageish = /home|painel|revisao|capa|lista|header/i.test(sel);
      if (pageish) {
        const t = (el.innerText || "").replace(/\s+/g, " ").trim();
        if (t.length < 8) return false;
      }
      return true;
    },
    selector,
    { timeout }
  );
  await page.waitForTimeout(200);
}

/**
 * Navegação SPA (sem reload) — evita tela branca entre módulos.
 * Sempre __moopeNav (path+query). Nunca clicar href parcial. Nunca page.goto no record.
 * Hold só some depois do destino pintar.
 */
export async function spaGoto(page, urlPath, { hold = true, until = null, timeout = 25000 } = {}) {
  const raw = String(urlPath || "/dashboard").trim() || "/dashboard";
  let pathOnly = raw;
  try {
    if (/^https?:/i.test(raw)) {
      const u = new URL(raw);
      pathOnly = u.pathname + u.search;
    }
  } catch {
    pathOnly = raw.startsWith("/") ? raw : `/${raw}`;
  }
  if (!pathOnly.startsWith("/")) pathOnly = `/${pathOnly}`;

  const cur = new URL(page.url());
  if (`${cur.pathname}${cur.search}` === pathOnly) {
    await waitReady(page);
    if (until) await waitDestPainted(page, until);
    await dismissPresentationTips(page);
    return { mode: "same" };
  }

  if (hold) {
    if (await pageHasOpenOverlay(page)) await waitOverlayFullyGone(page, { timeout: 5000 });
    await installNavHold(page);
  }

  try {
    const modo = await page
      .evaluate((path) => {
        if (typeof window.__moopeNav === "function") {
          window.__moopeNav(path);
          return "spa";
        }
        return "full";
      }, pathOnly)
      .catch(() => "full");

    if (modo === "full") {
      // Next não tem __moopeNav. Reload com o frame anterior congelado (sessionStorage).
      await page.goto(pathOnly, { waitUntil: "domcontentloaded", timeout }).catch(() => {});
    }

    await page
      .waitForFunction(
        (p) => {
          const now = window.location.pathname + window.location.search;
          return now === p || window.location.pathname === p.split("?")[0];
        },
        pathOnly,
        { timeout: 8000 }
      )
      .catch(() => {});

    if (until) {
      await waitDestPainted(page, until, { timeout });
    } else {
      await waitReady(page);
      await page.waitForTimeout(280);
    }
  } finally {
    if (hold) await removeNavHold(page);
  }
  await dismissPresentationTips(page);
  return { mode: "spa" };
}

export async function pageHasOpenOverlay(page) {
  return page.evaluate(() => {
    const nodes = [
      ...document.querySelectorAll("[data-radix-dialog-overlay], [data-radix-dialog-content]"),
      ...document.querySelectorAll("[data-state='open']"),
    ];
    return nodes.some((el) => {
      const st = window.getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.05) return false;
      const r = el.getBoundingClientRect();
      return r.width > 20 && r.height > 20;
    });
  });
}

/** Fecha popup de verdade — overlay some, página de baixo pinta. Sem isso o hold vira tela preta. */
export async function waitOverlayFullyGone(page, { timeout = 8000, until = null } = {}) {
  await page.evaluate(() => document.getElementById("__tutorial_nav_hold")?.remove()).catch(() => {});
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (!(await pageHasOpenOverlay(page))) break;
    await page.keyboard.press("Escape").catch(() => {});
    const cancel = page
      .locator("[data-radix-dialog-content] button:has-text('Cancelar'), [data-radix-dialog-content] button:has-text('Fechar'), [data-radix-dialog-content] button:has-text('Entendi'), [data-tutorial='whats-new-ok']")
      .first();
    if (await cancel.isVisible().catch(() => false)) {
      await cancel.click({ force: true }).catch(() => {});
    }
    await page.waitForTimeout(160);
  }
  await page
    .locator("[data-radix-dialog-overlay]")
    .first()
    .waitFor({ state: "detached", timeout: 2500 })
    .catch(() => {});
  await page.waitForTimeout(280);
  if (until) await waitDestPainted(page, until, { timeout: 12000 });
}

/** Congela último frame por cima da UI (sobrevive à troca de rota SPA). */
export async function installNavHold(page) {
  try {
    if (await pageHasOpenOverlay(page)) {
      await waitOverlayFullyGone(page, { timeout: 5000 });
    }
    const shot = await page.screenshot({ type: "jpeg", quality: 72 });
    const b64 = Buffer.isBuffer(shot) ? shot.toString("base64") : String(shot || "");
    if (!b64 || b64.length < 80) return;
    await page.evaluate((img) => {
      let el = document.getElementById("__tutorial_nav_hold");
      if (!el) {
        el = document.createElement("div");
        el.id = "__tutorial_nav_hold";
        el.setAttribute("data-tutorial-ignore", "1");
        el.style.cssText = "position:fixed;inset:0;z-index:2147483646;background:transparent;pointer-events:none;";
        const i = document.createElement("img");
        i.alt = "";
        i.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
        el.appendChild(i);
        document.documentElement.appendChild(el);
      }
      const imgEl = el.querySelector("img");
      if (imgEl) imgEl.src = "data:image/jpeg;base64," + img;
      el.style.display = "block";
      try {
        sessionStorage.setItem("__tutorial_nav_hold_b64", img);
      } catch {
        /* ignore */
      }
    }, b64);
  } catch {
    /* ignore — grava sem hold */
  }
}

export async function removeNavHold(page) {
  try {
    await page.evaluate(() => {
      try {
        sessionStorage.removeItem("__tutorial_nav_hold_b64");
      } catch {
        /* ignore */
      }
      document.getElementById("__tutorial_nav_hold")?.remove();
    });
  } catch {
    /* ignore */
  }
}

/**
 * Pré-aquece rotas do tutorial (Next.js local compila na 1ª visita → atraso/branco).
 */
export async function dismissPresentationTips(page) {
  await page
    .evaluate(() => {
      try {
        window.__MOOPE_TUTORIAL_SUPPRESS_TIPS__ = true;
        sessionStorage.setItem("moope_tutorial_suppress_tips", "1");
      } catch {
        /* ignore */
      }
    })
    .catch(() => {});
  await page.waitForTimeout(450);
  const tip = page.locator("[data-tutorial='whats-new-dialog']").first();
  if (await tip.isVisible().catch(() => false)) {
    await waitOverlayFullyGone(page, { timeout: 5000 });
  }
}

export async function applyDismissStorageKeys(page, tutorial) {
  await dismissPresentationTips(page);
  const keys = tutorial?.dismissStorageKeys;
  if (!Array.isArray(keys) || !keys.length) return;
  await page.evaluate((list) => {
    for (const k of list) {
      try {
        window.localStorage.setItem(k, "1");
        window.sessionStorage.setItem(`moope_whatsnew_session_${k}`, "1");
      } catch {
        /* ignore */
      }
    }
  }, keys);
}

export async function waitStartPainted(page, tutorial) {
  const ready = tutorial.readySelector;
  const timeout = Math.max(45000, Number(tutorial.readyTimeoutMs) || 0);
  await applyDismissStorageKeys(page, tutorial);
  if (ready) {
    await page.locator(ready).first().waitFor({ state: "visible", timeout });
    await waitOverlayFullyGone(page, { timeout: 8000, until: ready }).catch(() => {});
    await page.waitForTimeout(350);
    return;
  }
  const start = tutorial.startUrl || "/dashboard";
  if (/dashboard/i.test(start)) {
    await waitDashboardPainted(page);
    return;
  }
  await waitReady(page, { timeout: 45000 });
  await page.waitForTimeout(400);
}

export async function warmupTutorialRoutes(page, tutorial) {
  const start = tutorial.startUrl || "/dashboard";
  if (tutorial.skipWarmup) {
    log("RECORD", "warmup skip");
    await page.goto(start, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitStartPainted(page, tutorial).catch(() => {});
    return;
  }
  await page.goto(start, { waitUntil: "domcontentloaded", timeout: 60000 });
  await applyDismissStorageKeys(page, tutorial);
  const urls = collectTutorialUrls(tutorial);
  log("RECORD", `warmup ${urls.length} rota(s)...`);
  for (const u of urls) {
    try {
      await page.goto(u, { waitUntil: "domcontentloaded", timeout: 60000 });
      await waitReady(page, { timeout: 45000 }).catch(() => {});
      await page.waitForTimeout(200);
    } catch {
      /* rota opcional */
    }
  }
  await page.goto(start, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitStartPainted(page, tutorial).catch(() => {});
}

async function ensureSidebarExpanded(page) {
  const narrow = await page.evaluate(() => {
    const nav = document.querySelector('[data-tutorial="sidebar"]');
    if (!nav) return false;
    return nav.getBoundingClientRect().width > 0 && nav.getBoundingClientRect().width < 80;
  });
  if (narrow) {
    const toggle = page.locator('button[title="Expandir menu"]').first();
    if ((await toggle.count()) > 0) {
      await toggle.click();
      await page.waitForTimeout(300);
    }
  }
}

async function coverDocuments(page) {
  await page
    .evaluate(() => {
      const re = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g;
      if (!document.body) return;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const n of nodes) {
        const el = n.parentElement;
        if (!el || el.closest("[data-tutorial-ignore]")) continue;
        const raw = n.nodeValue || "";
        if (!re.test(raw)) {
          re.lastIndex = 0;
          continue;
        }
        re.lastIndex = 0;
        n.nodeValue = raw.replace(re, "•••.•••.•••-••");
      }
    })
    .catch(() => {});
}

async function rehydrateRecordingFx(page, showCursor) {
  await ensureHighlightStyles(page);
  if (showCursor) await ensureRecordingCursor(page);
  await coverDocuments(page);
}

async function waitUntilAbs(page, deadlineMs) {
  const remaining = deadlineMs - Date.now();
  if (remaining > 16) await page.waitForTimeout(remaining);
}

function wantsPulse(step) {
  if (step.pulse === true) return true;
  if (step.pulse === false) return false;
  const sel = String(step.selector || "");
  return sel.includes("menu-") || step.action === "openMenu";
}

function isOptionalStepSafe(step) {
  return step?.optional === true || step?.ifExists === true;
}

/** Celular centralizado em 1920×1080 — sem setViewport (evita faixa cinza no canto). */
async function applyPhoneFrame(page) {
  await page.evaluate(() => {
    document.documentElement.classList.add("tutorial-phone");
    if (document.getElementById("tutorial-phone-style")) return;
    const s = document.createElement("style");
    s.id = "tutorial-phone-style";
    s.textContent = `
      html.tutorial-phone { background: #1a1c21 !important; }
      html.tutorial-phone body { background: #1a1c21 !important; margin: 0 !important; }
      html.tutorial-phone #__next {
        width: 390px !important;
        max-width: 390px !important;
        margin: 36px auto 48px !important;
        background: #fff !important;
        border-radius: 28px !important;
        box-shadow: 0 0 0 10px #111318, 0 28px 80px rgba(0,0,0,.45);
        overflow: hidden;
        min-height: 780px;
      }
      html.tutorial-phone [data-tutorial='ajuda-moope-launcher'] { display: none !important; }
    `;
    document.head.appendChild(s);
  });
  await page.waitForTimeout(250);
}

async function removePhoneFrame(page) {
  await page.evaluate(() => {
    document.documentElement.classList.remove("tutorial-phone");
  }).catch(() => {});
}

async function armPdfCapture(page) {
  await page.evaluate(() => {
    if (window.__tutPdfHooked) return;
    window.__tutPdfUrl = "";
    window.__tutPdfHooked = true;
    window.open = (url) => {
      window.__tutPdfUrl = String(url || "");
      return { closed: false, focus() {}, close() {} };
    };
  });
}

function pdfJsBundle() {
  if (!pdfJsSource) {
    pdfJsSource = fs.readFileSync(path.join(PDFJS_DIR, "pdf.min.mjs"), "utf8");
    pdfWorkerSource = fs.readFileSync(path.join(PDFJS_DIR, "pdf.worker.min.mjs"), "utf8");
  }
  return { pdfJsSource, pdfWorkerSource };
}

/** Mostra o PDF na mesma aba. Cobre CPF e CNPJ antes de gravar. */
async function showCapturedPdf(page, step) {
  if (await page.locator("#__tutorial_pdf").count()) return;
  await armPdfCapture(page);
  const handle = await page
    .waitForFunction(() => (window.__tutPdfUrl ? window.__tutPdfUrl : null), { timeout: 20000 })
    .catch(() => null);
  const rawUrl = handle ? await handle.jsonValue() : "";
  if (!rawUrl) throw new Error("PDF não capturado — o botão não abriu o arquivo");
  let b64 = "";
  if (rawUrl.startsWith("blob:")) {
    b64 = await page.evaluate(async (u) => {
      const r = await fetch(u);
      const buf = await r.arrayBuffer();
      let s = "";
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 0x8000) {
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return btoa(s);
    }, rawUrl);
  } else {
    const abs = new URL(rawUrl, page.url()).href;
    const resp = await page.request.get(abs);
    if (!resp.ok()) throw new Error(`PDF HTTP ${resp.status()}`);
    b64 = (await resp.body()).toString("base64");
  }
  const { pdfJsSource: lib, pdfWorkerSource: worker } = pdfJsBundle();
  const pages = await page.evaluate(
    async ({ b64, lib, worker, title }) => {
      const workerUrl = URL.createObjectURL(new Blob([worker], { type: "text/javascript" }));
      const libUrl = URL.createObjectURL(new Blob([lib], { type: "text/javascript" }));
      const pdfjs = await import(libUrl);
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const doc = await pdfjs.getDocument({ data: bin }).promise;
      const root = document.createElement("div");
      root.id = "__tutorial_pdf";
      root.setAttribute("data-tutorial-keep-pos", "1");
      root.style.cssText =
        "position:fixed;inset:0;z-index:2147483000;background:#e7e9ee;display:flex;flex-direction:column;font-family:system-ui,sans-serif;";
      const bar = document.createElement("div");
      bar.textContent = title || "Extrato do investidor";
      bar.style.cssText =
        "height:52px;display:flex;align-items:center;padding:0 28px;background:#111827;color:#fff;font-weight:650;font-size:16px;flex:none;";
      const scroller = document.createElement("div");
      scroller.style.cssText = "flex:1;overflow:auto;padding:28px 0 64px;";
      root.append(bar, scroller);
      document.body.append(root);
      const coverDocs = (ctx, pdfPage, viewport) => {
        return pdfPage.getTextContent().then((tc) => {
          const rectOf = (item) => {
            const m = item.transform;
            const vt = viewport.transform;
            const x = vt[0] * m[4] + vt[2] * m[5] + vt[4];
            const y = vt[1] * m[4] + vt[3] * m[5] + vt[5];
            const h = Math.max(12, Math.hypot(vt[2] * m[3] + vt[0] * m[2], vt[3] * m[3] + vt[1] * m[2]) || 14);
            const w = Math.max(18, (item.width || 36) * viewport.scale);
            return { x, y: y - h, w, h: h + 5, pdfY: m[5], pdfX: m[4] };
          };
          const items = tc.items.map((item) => ({ item, r: rectOf(item), s: String(item.str || "") }));
          const isDoc = (s) => {
            const compact = s.replace(/\s/g, "");
            if (/\d{3}\.\d{3}\.\d{3}-\d{2}/.test(compact)) return true;
            return /^\d{11,14}$/.test(compact);
          };
          const docs = items.filter((it) => isDoc(it.s));
          ctx.fillStyle = "#ffffff";
          for (const docItem of docs) {
            ctx.fillRect(docItem.r.x - 3, docItem.r.y - 2, docItem.r.w + 10, docItem.r.h + 4);
            if (/\d{3}\.\d{3}\.\d{3}-\d{2}/.test(docItem.s)) {
              for (const other of items) {
                if (other === docItem) continue;
                if (Math.abs(other.r.pdfY - docItem.r.pdfY) > 1.5) continue;
                if (other.r.pdfX >= docItem.r.pdfX) continue;
                ctx.fillRect(other.r.x - 2, other.r.y - 2, other.r.w + 6, other.r.h + 4);
              }
            }
          }
        });
      };
      for (let i = 1; i <= doc.numPages; i++) {
        const pdfPage = await doc.getPage(i);
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: Math.min(1500 / base.width, 2) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.cssText =
          "display:block;width:min(920px, calc(100% - 48px));height:auto;margin:0 auto 18px;background:#fff;box-shadow:0 10px 28px rgba(15,23,42,.16);";
        const wrap = document.createElement("div");
        wrap.setAttribute("data-tutorial-pdf-page", String(i));
        wrap.append(canvas);
        scroller.append(wrap);
        const ctx = canvas.getContext("2d");
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
        await coverDocs(ctx, pdfPage, viewport);
      }
      scroller.scrollTop = 0;
      return doc.numPages;
    },
    { b64, lib, worker, title: step.title || "Extrato do investidor" }
  );
  log("PDF", `${pages} página(s) na tela`);
}

async function runNamedAction(page, step, loc, showCursor) {
  const action = String(step.action || "").trim();
  const pulse = wantsPulse(step);

  switch (action) {
    case "goto": {
      const url = step.url || "/dashboard";
      const destSel = step.selector || step.waitFor || null;
      if (step.hard === true) {
        const boot = await page.context().newCDPSession(page).catch(() => null);
        await boot?.send("Emulation.setDefaultBackgroundColorOverride", {
          color: { r: 15, g: 23, b: 42, a: 1 },
        }).catch(() => {});
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
        await waitReady(page, { timeout: 60000 });
        if (destSel) await waitDestPainted(page, destSel);
        await page.evaluate(() => {
          window.__tutBootDone = true;
          try { sessionStorage.setItem("tut_boot_done", "1"); } catch { /* ignore */ }
          document.getElementById("__tut_boot")?.remove();
        }).catch(() => {});
        await boot?.send("Emulation.setDefaultBackgroundColorOverride", {}).catch(() => {});
        await boot?.detach().catch(() => {});
      } else {
        await spaGoto(page, url, {
          hold: step.hold !== false,
          until: destSel,
          timeout: Number(step.waitTimeoutMs) || 25000,
        });
      }
      await ensureSidebarExpanded(page);
      await rehydrateRecordingFx(page, showCursor);

      if (destSel) {
        const dest = page.locator(destSel).first();
        try {
          await waitDestPainted(page, destSel, { timeout: Number(step.waitTimeoutMs) || 12000 });
          if (/view-inv-hero|view-inv-kpis|previewinvestidor/i.test(`${destSel} ${url}`)) {
            await scrollWindowTop(page);
          } else if (shouldPinStart(step)) {
            await pinSectionTop(page, destSel, { align: step.pin === "center" ? "center" : "start" });
          }
          await highlightElement(page, dest, { pulse }).catch(() => {});
        } catch (err) {
          if (!isOptionalStepSafe(step)) {
            throw new Error(
              `goto falhou: URL=${page.url()} destino=${url} seletor não pintou: ${destSel}`
            );
          }
        }
      } else if (loc && (await loc.count()) > 0) {
        await highlightElement(page, loc, { pulse }).catch(() => {});
      }
      if (step.phoneFrame === true) await applyPhoneFrame(page);
      else await removePhoneFrame(page);
      break;
    }
    case "show":
    case "highlight":
    case "narration":
    case "scrollIntoView":
    case "pin": {
      const pinSel = step.selector || null;
      if (step.noScroll === true) {
        /* menu flutuante / overlay — não mexer no scroll */
      } else if (action === "pin" && /view-inv-hero|view-inv-kpis/i.test(String(pinSel || ""))) {
        await scrollWindowTop(page);
      } else if (pinSel && (shouldPinStart(step) || action === "pin")) {
        await pinSectionTop(page, pinSel, { align: step.pin === "center" ? "center" : "start" });
      } else if (loc && (await loc.count()) > 0) {
        await smoothScrollIntoView(page, loc).catch(() => {});
      }
      if (loc && (await loc.count()) > 0 && action !== "pin") {
        await smoothMoveToLocator(page, loc).catch(() => {});
        await highlightElement(page, loc, { pulse });
      }
      break;
    }
    case "hover": {
      if (!loc) throw new Error("hover exige selector");
      await smoothScrollIntoView(page, loc);
      await smoothMoveToLocator(page, loc);
      await highlightElement(page, loc, { pulse });
      await loc.hover({ force: false });
      break;
    }
    case "click": {
      if (!step.selector) throw new Error("click exige selector");
      const clickLoc = page.locator(step.selector).first();
      await clickLoc.waitFor({ state: "visible", timeout: 25000 });
      const loc = clickLoc;
      const sel = String(step.selector || "");
      const expectNav =
        step.expectNav === true ||
        step.holdNav === true ||
        step.advance === true ||
        /abrir-primeiro|abrir-rodrigo|editar|href=/i.test(sel);
      const waitSelEarly = step.waitFor || step.selectorDest || null;
      const useHold = step.holdNav === true && !isDialogSelector(waitSelEarly);
      // Opção de lista (Radix Select): o trajeto suave do mouse passa pela seta de rolagem
      // da lista, que rola sozinha, e o clique cai fora da opção.
      const isListOption = /role=['"]option/.test(sel);
      if (step.noScroll === true) {
        await waitBoxStable(page, loc);
      } else if (isListOption) {
        await loc.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
        await waitBoxStable(page, loc);
      } else {
        await smoothScrollIntoView(page, loc).catch(() => {});
        await waitBoxStable(page, loc);
        await smoothMoveToLocator(page, loc).catch(() => {});
      }
      await page.waitForTimeout(120);
      await waitBoxStable(page, loc);
      await flashClickCursor(page);
      if (useHold) await installNavHold(page);
      try {
        if (step.jsClick) {
          await page.evaluate((sel) => {
            const el = document.querySelector(sel);
            el?.click();
          }, step.selector);
        } else if (isListOption) {
          await loc.click({ delay: 60, timeout: 8000 }).catch(() => loc.click({ delay: 60, force: true }));
        } else {
          await loc.click({ delay: 60, force: true });
        }
        const waitSel = step.waitFor || step.selectorDest || null;
        if (waitSel) {
          await rehydrateRecordingFx(page, showCursor);
          try {
            await waitDestPainted(page, waitSel, {
              timeout: Number(step.waitTimeoutMs) || (useHold ? 12000 : 25000),
            });
            if (isDialogSelector(waitSel) || selectorNeedsLocator(waitSel) || step.noScroll === true) {
              /* overlay ou seletor de texto (querySelector não entende): não rolar */
            } else if (/view-inv-hero|view-inv-kpis/i.test(waitSel)) {
              await scrollWindowTop(page);
            } else if (/view-inv-card/i.test(waitSel)) {
              await pinSectionTop(page, waitSel, { align: "center" });
            } else if (shouldPinStart({ selector: waitSel, pin: "start" })) {
              await pinSectionTop(page, waitSel, { align: "start" });
            }
          } catch (err) {
            if (step.url) {
              await spaGoto(page, step.url, { hold: false, until: waitSel });
            } else if (!isOptionalStepSafe(step)) {
              await page.screenshot({ path: "/tmp/tutorial-click-erro.png" }).catch(() => {});
              const abertos = await page
                .locator("[role='alertdialog'], [role='dialog']")
                .allInnerTexts()
                .catch(() => []);
              if (abertos.length) log("ERRO-TELA", JSON.stringify(abertos).slice(0, 600));
              throw new Error(`click: destino não pintou (${waitSel}) ${err?.message || ""} url=${page.url()}`);
            }
          }
        } else if (expectNav) {
          await rehydrateRecordingFx(page, showCursor);
          await page.waitForTimeout(800);
        }
      } finally {
        if (useHold) await removeNavHold(page);
      }
      break;
    }
    case "upload": {
      if (!step.selector || !step.file) throw new Error("upload exige selector e file");
      const input = page.locator(step.selector).first();
      await input.waitFor({ state: "attached", timeout: 15000 });
      await input.setInputFiles(step.file);
      if (step.waitFor) {
        await waitDestPainted(page, step.waitFor, { timeout: Number(step.timeoutMs) || 50000 });
      }
      break;
    }
    case "type":
    case "fill": {
      if (!loc) throw new Error(`${action} exige selector`);
      const fromSession = step.textFromSession
        ? String(await page.evaluate((k) => sessionStorage.getItem(k) || "", String(step.textFromSession)) || "")
        : "";
      if (step.textFromSession && !fromSession.trim()) {
        throw new Error(`type: ${step.textFromSession} vazio`);
      }
      const text = fromSession || String(
        step.text ??
          step.value ??
          (step.textEnv ? process.env[step.textEnv] : "") ??
          ""
      );
      await loc.waitFor({ state: "visible", timeout: 25000 });
      await smoothScrollIntoView(page, loc);
      await smoothMoveToLocator(page, loc).catch(() => {});
      await highlightElement(page, loc, { pulse });
      if (step.fillDirect) {
        // Campo de data: digitar dígitos depende do idioma do navegador; fill aceita AAAA-MM-DD.
        await loc.fill(text);
        if (step.waitFor) {
          await waitDestPainted(page, step.waitFor, { timeout: Number(step.waitTimeoutMs) || 25000 });
        }
        break;
      }
      await loc.click({ delay: 40 });
      await loc.fill("");
      // Campo numérico controlado volta para "0" ao limpar; sem selecionar, "4" vira "04".
      const isNumberInput = await loc.evaluate((el) => el.type === "number").catch(() => false);
      if (isNumberInput) await loc.press("ControlOrMeta+a").catch(() => {});
      if (text) await loc.type(text, { delay: Number(step.typeDelayMs) || 45 });
      break;
    }
    case "select": {
      if (!loc) throw new Error("select exige selector");
      await loc.waitFor({ state: "visible", timeout: 25000 });
      await smoothScrollIntoView(page, loc);
      await smoothMoveToLocator(page, loc).catch(() => {});
      await highlightElement(page, loc, { pulse });
      if (step.labelMatch) {
        await loc.selectOption({ label: new RegExp(String(step.labelMatch), "i") });
      } else {
        await loc.selectOption(String(step.value ?? step.text ?? ""));
      }
      break;
    }
    case "press": {
      const key = String(step.key || "Escape");
      await page.keyboard.press(key);
      await page.waitForTimeout(200);
      break;
    }
    case "openMenu":
    case "closeMenu": {
      if (!loc) throw new Error(`${action} exige selector`);
      await ensureSidebarExpanded(page);
      // Já aberto? (chevron rotacionado / filhos visíveis) — evita fechar ao clicar de novo
      if (action === "openMenu") {
        const alreadyOpen = await loc.evaluate((el) => {
          const chevron = el.querySelector("svg.rotate-180, .rotate-180");
          if (chevron) return true;
          const li = el.closest("li");
          const panel = li?.querySelector(":scope > div");
          if (!panel) return false;
          const st = window.getComputedStyle(panel);
          return st.maxHeight && st.maxHeight !== "0px" && st.opacity !== "0";
        }).catch(() => false);
        if (alreadyOpen) {
          await highlightElement(page, loc, { pulse }).catch(() => {});
          break;
        }
      }
      await loc.scrollIntoViewIfNeeded();
      await smoothMoveToLocator(page, loc);
      await highlightElement(page, loc, { pulse: action === "openMenu" ? pulse : false });
      await page.waitForTimeout(120);
      await flashClickCursor(page);
      await loc.click({ delay: 55 });
      await page.waitForTimeout(400);
      break;
    }
    case "scroll": {
      await smoothScrollBy(page, Number(step.deltaY || 350));
      break;
    }
    case "moveMouse": {
      if (!loc) throw new Error("moveMouse exige selector");
      await smoothMoveToLocator(page, loc);
      break;
    }
    case "rememberInput": {
      if (!loc) throw new Error("rememberInput exige selector");
      rememberedUrl = String((await loc.inputValue().catch(() => "")) || "").trim();
      if (!rememberedUrl) throw new Error("rememberInput: input sem URL");
      break;
    }
    case "setViewport": {
      // Evitar: encolhe o conteúdo no canto e deixa faixa cinza. Use phoneFrame.
      const width = Number(step.width) || 390;
      const height = Number(step.height) || 844;
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(350);
      break;
    }
    case "waitOverlayGone":
    case "closeDialog": {
      await waitOverlayFullyGone(page, {
        timeout: 8000,
        until: step.waitFor || step.selector || null,
      });
      await rehydrateRecordingFx(page, showCursor);
      break;
    }
    case "phoneFrame": {
      await applyPhoneFrame(page);
      break;
    }
    case "gotoFromInput":
    case "gotoRemembered": {
      let url = rememberedUrl;
      if (action === "gotoFromInput") {
        if (!loc) throw new Error("gotoFromInput exige selector");
        url = String((await loc.inputValue().catch(() => "")) || rememberedUrl || "").trim();
      }
      if (!url) throw new Error(`${action}: URL vazia`);
      rememberedUrl = url;
      const dest = step.waitFor || step.selectorDest || null;
      const here = new URL(page.url());
      let target = null;
      try { target = new URL(url, here); } catch { target = null; }
      if (step.hard === true || (target && target.origin !== here.origin)) {
        await page.addInitScript(() => {
          const paint = () => {
            try { if (sessionStorage.getItem("tut_boot_done") === "1") return; } catch { /* ignore */ }
            if (window.__tutBootDone || document.getElementById("__tut_boot")) return;
            const d = document.createElement("div");
            d.id = "__tut_boot";
            d.setAttribute("data-tutorial-keep-pos", "1");
            d.style.cssText =
              "position:fixed;inset:0;z-index:2147483646;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;font:600 22px system-ui,sans-serif;";
            d.textContent = "Abrindo a próxima tela";
            (document.body || document.documentElement).appendChild(d);
          };
          if (document.body) paint();
          document.addEventListener("DOMContentLoaded", paint);
        });
        await page.goto(target ? target.href : url, { waitUntil: "domcontentloaded", timeout: 60000 });
        await rehydrateRecordingFx(page, showCursor);
        if (dest) {
          await page.locator(dest).first().waitFor({ state: "visible", timeout: 25000 });
          await page.waitForTimeout(200);
        }
        await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
        await page.evaluate(() => {
          window.__tutBootDone = true;
          try { sessionStorage.setItem("tut_boot_done", "1"); } catch { /* ignore */ }
          document.getElementById("__tut_boot")?.remove();
        }).catch(() => {});
        break;
      }
      await spaGoto(page, url, { hold: step.hold !== false, until: dest });
      await rehydrateRecordingFx(page, showCursor);
      if (dest) {
        await page.locator(dest).first().waitFor({ state: "visible", timeout: 25000 });
        await page.waitForTimeout(200);
      }
      if (step.phoneFrame === true) await applyPhoneFrame(page);
      else await removePhoneFrame(page);
      break;
    }
    case "eval": {
      const src = String(step.script || step.code || "").trim();
      if (!src) throw new Error("eval exige script");
      await page.evaluate(async (code) => {
        // helper do mapa / passos pontuais do tutorial
        // eslint-disable-next-line no-eval
        return await eval(code);
      }, src);
      await page.waitForTimeout(Number(step.pauseMs) || 80);
      break;
    }
    case "pdfCapture": {
      await armPdfCapture(page);
      break;
    }
    case "showPdf": {
      await showCapturedPdf(page, step);
      break;
    }
    case "closePdf": {
      await page.evaluate(() => document.getElementById("__tutorial_pdf")?.remove()).catch(() => {});
      break;
    }
    case "wait":
    case "pause":
    case "screenshot":
      if (step.waitFor) {
        await page.locator(step.waitFor).first().waitFor({
          state: step.waitVisible === true ? "visible" : "attached",
          timeout: 25000,
        });
      }
      break;
    default:
      throw new Error(`Ação desconhecida: ${action}`);
  }
}

/**
 * Gravação sincronizada por timestamps absolutos da timeline (anti-drift).
 * @param {object} timeline - buildTimeline()
 */
export async function runTutorialSynced(page, tutorial, timeline, opts = {}) {
  const { debug = false, showCursor = true, skipInitialGoto = false } = opts;

  await injectHighlightStyles(page);
  if (showCursor) await injectRecordingCursor(page);
  if (tutorial.mask?.length) await applyMask(page, tutorial.mask);

  page.on("popup", async (popup) => {
    try {
      await popup.close();
    } catch {
      /* ignore */
    }
  });

  if (!skipInitialGoto) {
    await page.goto(tutorial.startUrl || "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitReady(page);
    await waitDashboardPainted(page);
  }
  await ensureSidebarExpanded(page);
  await rehydrateRecordingFx(page, showCursor);

  const introMs = 400;
  await page.waitForTimeout(introMs);
  const t0 = Date.now();

  const byIndex = new Map(timeline.entries.map((e) => [e.index, e]));
  const total = tutorial.steps.length;
  const alreadyDone = new Set();
  const actual = {};

  function locFor(st) {
    if (!st.selector) return null;
    const vis = page.locator(st.selector).filter({ visible: true }).first();
    return vis;
  }

  async function execStep(idx) {
    const st = tutorial.steps[idx];
    const loc = locFor(st);
    const started = Date.now() - t0;
    await rehydrateRecordingFx(page, showCursor);
    if (tutorial.mask?.length) await applyMask(page, tutorial.mask);
    await runNamedAction(page, st, loc, showCursor);
    alreadyDone.add(idx);
    actual[idx + 1] = { startMs: started, endMs: Date.now() - t0 };
    return loc;
  }

  async function runSilentAhead(fromIdx) {
    for (let j = fromIdx; j < total; j++) {
      if (!byIndex.get(j + 1)) continue;
      const st = tutorial.steps[j];
      if (!isSilentChainStep(st)) break;
      if (alreadyDone.has(j)) continue;
      stepLog(j + 1, total, `${st.label || st.action} (antecipado)`);
      await execStep(j);
    }
  }

  for (let i = 0; i < total; i++) {
    const step = tutorial.steps[i];
    const entry = byIndex.get(i + 1);
    if (!entry) continue;

    const label = step.label || step.action || `step-${i + 1}`;
    if (!alreadyDone.has(i)) stepLog(i + 1, total, label);

    const startAbs = t0 + entry.startMs;
    const narrEndAbs = t0 + entry.startMs + entry.prePauseMs + entry.audioDurationMs;
    const endAbs = t0 + entry.endMs;

    try {
      await rehydrateRecordingFx(page, showCursor);
      if (!alreadyDone.has(i)) {
        await waitUntilAbs(page, startAbs);
        const loc = await execStep(i);
        if (loc && (await loc.count()) > 0 && step.holdHighlight !== false) {
          await highlightElement(page, loc, { pulse: false }).catch(() => {});
        }
      }

      await waitUntilAbs(page, narrEndAbs);

      if (step.afterAction) {
        const loc = step.selector ? page.locator(step.selector).first() : null;
        await runNamedAction(page, { ...step, action: step.afterAction, pulse: false }, loc, showCursor);
      }

      await clearHighlight(page);
      await runSilentAhead(i + 1);
      await waitUntilAbs(page, endAbs);
    } catch (err) {
      err.tutorialStep = { index: i + 1, action: step.action, selector: step.selector, label };
      throw err;
    } finally {
      await clearHighlight(page);
    }
  }

  // pequena folga final para o encode não cortar o último frame
  await page.waitForTimeout(400);
  const elapsed = Date.now() - t0;
  log("RECORD", `${(elapsed / 1000).toFixed(1)}s (timeline ${timeline.totalSec}s + intro)`);
  return { elapsedMs: elapsed + introMs, introMs, t0, actual };
}

/** Debug sem sync absoluto (usa durationMs dos speech items). */
export async function runTutorial(page, tutorial, opts = {}) {
  const { speechItems = [], showCursor = true, debug = false, skipInitialGoto = false } = opts;
  const fakeEntries = [];
  let cursor = 0;
  for (let i = 0; i < tutorial.steps.length; i++) {
    const sp = speechItems[i];
    if (sp?.skipped) continue;
    const pre = Number(tutorial.steps[i].prePauseMs) || 0;
    const post = Number(tutorial.steps[i].postPauseMs) || 0;
    const dur = sp?.durationMs || 2000;
    const total = pre + dur + post;
    fakeEntries.push({
      index: i + 1,
      startMs: cursor,
      endMs: cursor + total,
      prePauseMs: pre,
      postPauseMs: post,
      audioDurationMs: dur,
      totalDurationMs: total,
    });
    cursor += total;
  }
  return runTutorialSynced(page, tutorial, { entries: fakeEntries, totalSec: cursor / 1000 }, {
    debug,
    showCursor,
    skipInitialGoto,
  });
}

export { ensureSidebarExpanded };
