/**
 * Tour visual do produto — Playwright. Só lê e tira PNG.
 * Sem WAHA, sem QR, sem envio, sem mutação de produto.
 */
import fs from "node:fs";
import path from "node:path";

import { chromium, type Page } from "@playwright/test";

const APP = process.env.XRAY_URL ?? "http://127.0.0.1:3000";
const DESK = path.join(process.cwd(), "docs/product-xray/screenshots/desktop");
const MOB = path.join(process.cwd(), "docs/product-xray/screenshots/mobile");
const creds = JSON.parse(fs.readFileSync(".e2e-creds.json", "utf8")) as {
  password: string;
  users: Record<string, { email: string }>;
};

const DESKTOP_ROUTES: Array<{ id: string; href: string; extra?: (p: Page) => Promise<void> }> = [
  { id: "001-login", href: "/login" },
  { id: "002-inicio", href: "/app/inicio" },
  { id: "003-inbox", href: "/app/inbox" },
  { id: "006-funis", href: "/app/kanban" },
  { id: "008-contatos", href: "/app/contacts" },
  { id: "010-agenda", href: "/app/agenda" },
  { id: "011-campanhas", href: "/app/campanhas" },
  { id: "013-radar", href: "/app/radar" },
  { id: "014-desempenho", href: "/app/metrics" },
  { id: "015-assistentes", href: "/app/ai/agents" },
  { id: "016-automacoes", href: "/app/ai/followups" },
  { id: "017-conhecimento", href: "/app/ai/knowledge/sources" },
  { id: "018-ia-hub", href: "/app/ai" },
  { id: "019-conexoes", href: "/app/connections" },
  { id: "020-integracao-moope", href: "/app/integrations/moope" },
  { id: "021-meu-negocio", href: "/app/settings/business" },
  { id: "022-configuracoes", href: "/app/settings" },
  { id: "023-equipe", href: "/app/team" },
  { id: "024-etapas-funil", href: "/app/settings/tenant/pipelines" },
  { id: "025-respostas-rapidas", href: "/app/templates" },
  { id: "026-manual", href: "/app/manual" },
  { id: "027-alertas-ia", href: "/app/ai/inbox" },
  { id: "028-memoria", href: "/app/ai/memory" },
  { id: "029-skills", href: "/app/ai/skills" },
  { id: "030-provedores", href: "/app/ai/providers" },
  { id: "031-roteadores", href: "/app/ai/routers" },
  { id: "032-casos", href: "/app/ai/cases" },
  { id: "033-uso", href: "/app/ai/usage" },
  { id: "034-audit", href: "/app/audit" },
  { id: "035-lgpd", href: "/app/lgpd/requests" },
  { id: "036-marca", href: "/app/settings/marca" },
  { id: "037-perfil", href: "/app/settings/profile" },
  { id: "038-seguranca", href: "/app/settings/security" },
  { id: "039-distribuicao", href: "/app/settings/atendimento" },
  { id: "040-webhooks", href: "/app/webhooks" },
  { id: "041-evolucao", href: "/app/ai/evolution" },
  { id: "042-tipos-agenda", href: "/app/settings/tenant/agenda" },
  { id: "043-perfil-negocio", href: "/app/settings/perfil" },
  { id: "044-notificacoes", href: "/app/settings/notifications" },
  { id: "045-billing", href: "/app/settings/billing" },
  { id: "046-execucoes", href: "/app/ai/runs" },
  { id: "047-propostas", href: "/app/ai/proposals" },
  { id: "048-credenciais", href: "/app/ai/credentials" },
  { id: "049-assistente-simples", href: "/app/ai/agents/simples" },
  { id: "050-organizacao", href: "/app/settings/tenant" },
];

const MOBILE_ROUTES = [
  "002-inicio",
  "003-inbox",
  "006-funis",
  "008-contatos",
  "010-agenda",
  "011-campanhas",
  "013-radar",
  "014-desempenho",
  "015-assistentes",
  "016-automacoes",
  "017-conhecimento",
  "018-ia-hub",
  "019-conexoes",
  "020-integracao-moope",
  "021-meu-negocio",
  "022-configuracoes",
  "023-equipe",
  "026-manual",
];

async function shot(page: Page, dest: string) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: dest, fullPage: false });
  console.log("png", path.relative(process.cwd(), dest));
}

async function login(page: Page) {
  await page.goto(`${APP}/login`, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.locator("#email").fill(creds.users.manager?.email ?? creds.users.admin!.email);
  await page.locator("#password").fill(creds.password);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL(/\/app/, { timeout: 60_000 });
}

async function gotoQuiet(page: Page, href: string) {
  await page.goto(`${APP}${href}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForTimeout(900);
}

async function extraStates(page: Page, dir: string) {
  await gotoQuiet(page, "/app/inbox");
  const conversa = page.locator('a[href*="/app/inbox/"]').first();
  if (await conversa.count()) {
    await conversa.click();
    await page.waitForTimeout(1200);
    await shot(page, path.join(dir, "004-inbox-conversa.png"));
    const fila = page.getByRole("button", { name: /fila|aguardando/i }).first();
    if (await fila.count()) {
      await fila.click();
      await page.waitForTimeout(600);
    }
  }
  await gotoQuiet(page, "/app/inbox?scope=unassigned");
  await shot(page, path.join(dir, "005-inbox-fila.png"));

  await gotoQuiet(page, "/app/kanban");
  const funil = page.locator('a[href*="/app/pipelines/"]').first();
  if (await funil.count()) {
    await funil.click();
    await page.waitForTimeout(1400);
    await shot(page, path.join(dir, "007-kanban.png"));
  }

  await gotoQuiet(page, "/app/contacts");
  const contato = page.locator('a[href*="/app/contacts/"]').first();
  if (await contato.count()) {
    await contato.click();
    await page.waitForTimeout(1000);
    await shot(page, path.join(dir, "009-contato-360.png"));
  }

  await gotoQuiet(page, "/app/campanhas");
  const camp = page.locator('a[href*="/app/campanhas/"]').first();
  if (await camp.count()) {
    await camp.click();
    await page.waitForTimeout(900);
    await shot(page, path.join(dir, "012-campanha-detalhe.png"));
  }
}

async function main() {
  fs.mkdirSync(DESK, { recursive: true });
  fs.mkdirSync(MOB, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();

  await page.goto(`${APP}/login`, { waitUntil: "domcontentloaded" });
  await shot(page, path.join(DESK, "001-login.png"));
  await login(page);

  for (const r of DESKTOP_ROUTES) {
    if (r.id === "001-login") continue;
    await gotoQuiet(page, r.href);
    await shot(page, path.join(DESK, `${r.id}.png`));
  }
  await extraStates(page, DESK);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileSet = new Set(MOBILE_ROUTES);
  for (const r of DESKTOP_ROUTES) {
    if (!mobileSet.has(r.id)) continue;
    await gotoQuiet(page, r.href);
    await shot(page, path.join(MOB, `${r.id}.png`));
  }
  await extraStates(page, MOB);

  await browser.close();
  console.log("xray_shots_ok", APP);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
