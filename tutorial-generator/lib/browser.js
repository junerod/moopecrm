import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { config } from "../config/tutorial.config.js";

export async function launchBrowser({ headless = true, slowMo = 0 } = {}) {
  const opts = {
    headless,
    slowMo,
    args: ["--disable-dev-shm-usage"],
  };
  if (process.env.TUTORIAL_BROWSER_CHANNEL) opts.channel = process.env.TUTORIAL_BROWSER_CHANNEL;
  const browser = await chromium.launch(opts);
  return browser;
}

export async function newContext(browser, { recordVideoDir = null, storageState = null, viewport = null } = {}) {
  const size = viewport?.width && viewport?.height ? { ...viewport } : { ...config.viewport };
  const opts = {
    viewport: size,
    baseURL: config.baseUrl,
    ignoreHTTPSErrors: true,
  };
  if (storageState && fs.existsSync(storageState)) {
    opts.storageState = storageState;
  }
  if (recordVideoDir) {
    fs.mkdirSync(recordVideoDir, { recursive: true });
    opts.recordVideo = {
      dir: recordVideoDir,
      size,
    };
  }
  const context = await browser.newContext(opts);
  // Edição de outra pessoa no frontend recarrega a página no meio da gravação.
  // Sem conectar o socket do HMR, a tela fica como estava.
  if (process.env.TUTORIAL_HMR !== "1" && typeof context.routeWebSocket === "function") {
    await context.routeWebSocket(/\/_next\/webpack-hmr/, () => {});
  }
  await context.addInitScript(() => {
    try {
      window.__MOOPE_TUTORIAL_SUPPRESS_TIPS__ = true;
      sessionStorage.setItem("moope_tutorial_suppress_tips", "1");
    } catch {
      /* ignore */
    }
    // O badge do next dev (Compiling / N) não faz parte da tela do cliente.
    const esconderDev = () => {
      const root = document.head || document.documentElement;
      if (!root) return;
      if (!document.getElementById("tut-dev-hide")) {
        const estilo = document.createElement("style");
        estilo.id = "tut-dev-hide";
        estilo.setAttribute("data-tutorial-ignore", "1");
        estilo.textContent = "nextjs-portal{display:none!important;visibility:hidden!important;}";
        root.appendChild(estilo);
      }
      document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
    };
    esconderDev();
    setInterval(esconderDev, 400);
    // Login faz reload (location.assign). O freeze da tela anterior tem de nascer
    // no documento novo, senão o vídeo grava a página em branco enquanto carrega.
    try {
      const KEY = "__tutorial_nav_hold_b64";
      const existing = sessionStorage.getItem(KEY) || "";
      if (existing.length < 80) return;
      const paint = () => {
        let raw = "";
        try {
          raw = sessionStorage.getItem(KEY) || "";
        } catch {
          return;
        }
        const cur = document.getElementById("__tutorial_nav_hold");
        if (raw.length < 80) {
          cur?.remove();
          return;
        }
        if (cur) return;
        const root = document.documentElement;
        if (!root) return;
        const el = document.createElement("div");
        el.id = "__tutorial_nav_hold";
        el.setAttribute("data-tutorial-ignore", "1");
        el.style.cssText =
          "position:fixed;inset:0;z-index:2147483646;background:#312e81;pointer-events:none;";
        const i = document.createElement("img");
        i.alt = "";
        i.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
        i.src = "data:image/jpeg;base64," + raw;
        el.appendChild(i);
        root.appendChild(el);
      };
      paint();
      const timer = setInterval(paint, 80);
      setTimeout(() => clearInterval(timer), 20000);
    } catch {
      /* ignore */
    }
  });
  return context;
}

export function requireStorageState() {
  if (!fs.existsSync(config.paths.storageState)) {
    throw new Error(
      `Sessão não encontrada: ${config.paths.storageState}\nRode antes: npm run auth`
    );
  }
  return config.paths.storageState;
}

export function ensureDirs(...dirs) {
  for (const d of dirs) fs.mkdirSync(d, { recursive: true });
}

export function tutorialOutputDir(tutorialId) {
  const dir = path.join(config.paths.output, tutorialId);
  ensureDirs(dir, path.join(dir, "errors"), path.join(dir, "audio"));
  return dir;
}
