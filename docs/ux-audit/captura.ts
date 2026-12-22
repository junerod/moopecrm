/**
 * Tour visual — Playwright. Só lê e tira PNG. Sem WAHA, sem QR, sem envio.
 */
import fs from "node:fs";
import path from "node:path";

import { chromium, type Page } from "@playwright/test";

const APP = process.env.UX_AUDIT_URL ?? "http://127.0.0.1:3001";
const OUT = path.join(process.cwd(), "docs/ux-audit/screenshots");
const creds = JSON.parse(fs.readFileSync(".e2e-creds.json", "utf8")) as {
  password: string;
  users: Record<string, { email: string }>;
};

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  notebook: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
} as const;

async function shot(page: Page, rel: string) {
  const dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: dest, fullPage: false });
  console.log("png", rel);
}

async function login(page: Page) {
  await page.goto(`${APP}/login`, { waitUntil: "networkidle" });
  await page.locator("#email").fill(creds.users.manager!.email);
  await page.locator("#password").fill(creds.password);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL(/\/app/, { timeout: 60_000 });
}

async function gotoQuiet(page: Page, href: string) {
  await page.goto(`${APP}${href}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForTimeout(800);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await context.newPage();

  // A — login + início + meu negócio
  await page.goto(`${APP}/login`, { waitUntil: "networkidle" });
  await shot(page, "01-login/login-desktop-1440.png");
  await login(page);
  await gotoQuiet(page, "/app/inicio");
  await shot(page, "02-inicio/inicio-desktop-1440.png");
  await gotoQuiet(page, "/app/settings/business");
  await shot(page, "11-meu-negocio/meu-negocio-desktop-1440.png");

  // B — inbox
  await gotoQuiet(page, "/app/inbox");
  await shot(page, "03-inbox/inbox-lista-desktop-1440.png");
  const conversa = page.locator('[data-testid^="conversation-"], a[href*="/app/inbox/"]').first();
  if (await conversa.count()) {
    await conversa.click();
    await page.waitForTimeout(1200);
    await shot(page, "03-inbox/inbox-conversa-desktop-1440.png");
    await shot(page, "04-cockpit/inbox-cockpit-desktop.png");
  }

  // C — funis / kanban
  await gotoQuiet(page, "/app/kanban");
  await shot(page, "05-funis/funis-lista-desktop-1440.png");
  const funil = page.locator('li[data-testid^="funil-"] a, a[href*="/app/pipelines/"]').first();
  if (await funil.count()) {
    await funil.click();
    await page.waitForTimeout(1500);
    await shot(page, "06-kanban/kanban-quadro-desktop-1440.png");
    const card = page.getByRole("group", { name: /Lead:/i }).first();
    if (await card.count()) {
      await card.click();
      await page.waitForTimeout(800);
      await shot(page, "06-kanban/kanban-card-aberto-desktop.png");
      const dossie = page.getByRole("link", { name: /dossi|abrir|ver lead/i }).first();
      if (await dossie.count()) {
        await dossie.click();
        await page.waitForTimeout(1000);
        await shot(page, "06-kanban/dossie-desktop-1440.png");
      }
    }
  }

  // D — contatos
  await gotoQuiet(page, "/app/contacts");
  await shot(page, "07-contatos/contatos-lista-desktop-1440.png");
  const contato = page.locator('a[href*="/app/contacts/"]').first();
  if (await contato.count()) {
    await contato.click();
    await page.waitForTimeout(1000);
    await shot(page, "07-contatos/contato-ficha-desktop-1440.png");
  }

  // E — conhecimento
  await gotoQuiet(page, "/app/ai/knowledge/sources");
  await shot(page, "08-conhecimento/conhecimento-desktop-1440.png");
  const addKb = page.getByRole("button", { name: /adicionar|nova fonte|novo/i }).first();
  if (await addKb.count()) {
    await addKb.click();
    await page.waitForTimeout(500);
    await shot(page, "08-conhecimento/conhecimento-adicionar-desktop.png");
    await page.keyboard.press("Escape");
  }

  // F — assistentes
  await gotoQuiet(page, "/app/ai/agents");
  await shot(page, "09-assistentes/assistentes-lista-desktop-1440.png");
  await gotoQuiet(page, "/app/ai/agents/new");
  await shot(page, "09-assistentes/assistente-criar-desktop.png");
  await gotoQuiet(page, "/app/ai/agents/simples");
  await shot(page, "09-assistentes/assistente-simples-desktop.png");
  await gotoQuiet(page, "/app/settings/atendimento");
  await shot(page, "09-assistentes/modo-ia-desktop.png");

  // G — automações
  await gotoQuiet(page, "/app/ai/followups");
  await shot(page, "10-automacoes/automacoes-desktop-1440.png");
  for (const nome of ["Prontas", "Minhas", "Avançado"]) {
    const tab = page.getByRole("tab", { name: new RegExp(nome, "i") }).first();
    if (await tab.count()) {
      await tab.click();
      await page.waitForTimeout(400);
      await shot(page, `10-automacoes/automacoes-${nome.toLowerCase().replace("ç", "c").replace("á", "a")}-desktop.png`);
    }
  }

  // H — configs
  await gotoQuiet(page, "/app/settings");
  await shot(page, "12-configuracoes/config-hub-desktop-1440.png");
  await gotoQuiet(page, "/app/settings/tenant/whatsapp");
  await shot(page, "12-configuracoes/whatsapp-desktop.png");
  await gotoQuiet(page, "/app/team");
  await shot(page, "12-configuracoes/equipe-desktop.png");
  await gotoQuiet(page, "/app/settings/tenant/pipelines");
  await shot(page, "12-configuracoes/etapas-funil-desktop.png");
  await gotoQuiet(page, "/app/ai");
  await shot(page, "02-inicio/hub-ia-desktop-1440.png");

  // notebook 1280
  await page.setViewportSize(VIEWPORTS.notebook);
  await gotoQuiet(page, "/app/inbox");
  await shot(page, "03-inbox/inbox-notebook-1280.png");
  await gotoQuiet(page, "/app/kanban");
  await shot(page, "05-funis/funis-notebook-1280.png");
  await gotoQuiet(page, "/app/inicio");
  await shot(page, "02-inicio/inicio-notebook-1280.png");

  // mobile
  await page.setViewportSize(VIEWPORTS.mobile);
  await gotoQuiet(page, "/app/inbox");
  await shot(page, "13-mobile/inbox-mobile-lista.png");
  const convM = page.locator('a[href*="/app/inbox/"]').first();
  if (await convM.count()) {
    await convM.click();
    await page.waitForTimeout(1000);
    await shot(page, "13-mobile/inbox-mobile-conversa.png");
    const ficha = page.getByRole("button", { name: /ficha/i }).first();
    if (await ficha.count()) {
      await ficha.click();
      await page.waitForTimeout(600);
      await shot(page, "13-mobile/inbox-mobile-ficha.png");
      await page.keyboard.press("Escape");
    }
  }
  await gotoQuiet(page, "/app/kanban");
  await shot(page, "13-mobile/funis-mobile.png");
  const funilM = page.locator('a[href*="/app/pipelines/"]').first();
  if (await funilM.count()) {
    await funilM.click();
    await page.waitForTimeout(1200);
    await shot(page, "13-mobile/kanban-mobile.png");
  }
  await gotoQuiet(page, "/app/contacts");
  await shot(page, "13-mobile/contatos-mobile.png");
  await gotoQuiet(page, "/app/settings/business");
  await shot(page, "13-mobile/meu-negocio-mobile.png");
  await gotoQuiet(page, "/app/ai/knowledge/sources");
  await shot(page, "13-mobile/conhecimento-mobile.png");
  await gotoQuiet(page, "/app/ai/agents");
  await shot(page, "13-mobile/assistentes-mobile.png");
  await gotoQuiet(page, "/app/ai/followups");
  await shot(page, "13-mobile/automacoes-mobile.png");
  await gotoQuiet(page, "/app/inicio");
  await shot(page, "13-mobile/inicio-mobile.png");

  await browser.close();
  console.log("tour_ok", APP);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
