/**
 * Renderiza mermaid + wireframes para PNG. Fonte embutida no HTML (sem query).
 */
import fs from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

const ROOT = path.join(process.cwd(), "docs/product-xray");
const RENDER = path.join(ROOT, "_render");

const DIAGRAMS = [
  { file: "SITEMAP.mmd", out: "SITEMAP.png", title: "Sitemap do produto", w: 1800, h: 1400 },
  { file: "FUNCTIONAL_MAP.mmd", out: "FUNCTIONAL_MAP.png", title: "Mapa funcional", w: 1600, h: 1200 },
  { file: "COMMERCIAL_FLOW.mmd", out: "COMMERCIAL_FLOW.png", title: "Fluxo comercial", w: 1400, h: 1600 },
  { file: "MULTIATTENDANCE_FLOW.mmd", out: "MULTIATTENDANCE_FLOW.png", title: "Fluxo de multiatendimento", w: 1200, h: 1700 },
  { file: "AI_FLOW.mmd", out: "AI_FLOW.png", title: "Fluxo de IA", w: 1500, h: 1600 },
  { file: "KNOWLEDGE_RAG_ARCHITECTURE.mmd", out: "KNOWLEDGE_RAG_ARCHITECTURE.png", title: "Arquitetura RAG sobre o existente", w: 1500, h: 1500 },
  { file: "MOOPE_CRM_SYSTEM_MAP.mmd", out: "MOOPE_CRM_SYSTEM_MAP.png", title: "Mapa do sistema", w: 1700, h: 1400 },
];

function htmlFor(title: string, src: string): string {
  const escaped = src.replace(/</g, "&lt;");
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"/>
<style>
  html,body{margin:0;background:#f7f5f2;font-family:ui-sans-serif,system-ui,sans-serif}
  .wrap{padding:28px 36px}
  h1{font-size:22px;margin:0 0 16px;color:#1c1917}
  .mermaid{background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:28px}
</style></head>
<body><div class="wrap"><h1>${title}</h1>
<pre class="mermaid">${escaped}</pre></div>
<script type="module">
  import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    securityLevel: "loose",
    themeVariables: {
      fontFamily: "ui-sans-serif, system-ui, sans-serif",
      fontSize: "14px",
      primaryColor: "#e7eef8",
      primaryTextColor: "#1c1917",
      primaryBorderColor: "#64748b",
      lineColor: "#44403c",
      secondaryColor: "#f5f0e8",
      tertiaryColor: "#f1f5f9",
    },
  });
  await mermaid.run();
  document.documentElement.dataset.ready = "1";
</script></body></html>`;
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  for (const d of DIAGRAMS) {
    const src = fs.readFileSync(path.join(ROOT, d.file), "utf8");
    const tmp = path.join(RENDER, `tmp-${d.out.replace(".png", "")}.html`);
    fs.writeFileSync(tmp, htmlFor(d.title, src));
    await page.setViewportSize({ width: d.w, height: d.h });
    await page.goto(`file://${tmp}`, { waitUntil: "networkidle", timeout: 60_000 });
    await page.waitForFunction(() => document.documentElement.dataset.ready === "1", { timeout: 45_000 });
    await page.waitForTimeout(600);
    const svg = page.locator("svg").first();
    if (await svg.count()) {
      const box = await svg.boundingBox();
      if (box && box.height > 80) {
        await page.setViewportSize({
          width: Math.max(d.w, Math.ceil(box.width + 80)),
          height: Math.max(d.h, Math.ceil(box.height + 120)),
        });
        await page.waitForTimeout(200);
      }
    }
    await page.screenshot({ path: path.join(ROOT, d.out), fullPage: true });
    console.log("png", d.out);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`file://${path.join(RENDER, "knowledge-2.html")}`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(ROOT, "KNOWLEDGE_2_PROPOSAL.png"), fullPage: false });
  await page.goto(`file://${path.join(RENDER, "dashboard.html")}`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(ROOT, "HOME_DASHBOARD_PROPOSAL.png"), fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`file://${path.join(RENDER, "dashboard.html")}?mobile=1`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(ROOT, "HOME_DASHBOARD_PROPOSAL_MOBILE.png"), fullPage: false });
  console.log("wireframes_ok");

  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
