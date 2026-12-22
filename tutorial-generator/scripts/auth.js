import fs from "node:fs";
import path from "node:path";
import { createHmac } from "node:crypto";
import { config } from "../config/tutorial.config.js";
import { launchBrowser, newContext, ensureDirs } from "../lib/browser.js";
import { log } from "../lib/log.js";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(input) {
  const clean = input.toUpperCase().replace(/=+$/, "").replace(/\s/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of clean) {
    const idx = BASE32.indexOf(char);
    if (idx === -1) throw new Error("segredo TOTP inválido");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotp(secret, nowMs = Date.now()) {
  const counter = Math.floor(nowMs / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(code % 1_000_000).padStart(6, "0");
}

function msUntilNextTotpWindow(nowMs = Date.now()) {
  return 30_000 - (nowMs % 30_000);
}

function credencialDoSeed() {
  const file = path.resolve(config.root, "..", ".e2e-creds.json");
  if (!fs.existsSync(file)) return null;
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const admin = data.users?.admin;
  if (!admin?.email || !data.password) return null;
  return {
    user: admin.email,
    password: data.password,
    totp: data.admin_totp?.secret || "",
  };
}

async function preencherLogin(page, user, password) {
  await page.goto("/login", { waitUntil: "networkidle", timeout: 90000 });
  await page.locator("#email").waitFor({ state: "visible" });
  await page.locator("#email").fill(user);
  await page.locator("#password").fill(password);
  const preso = await page.locator("#email").inputValue();
  if (!preso) throw new Error("O campo de e-mail esvaziou antes do envio.");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForTimeout(800);
  const destino = page.waitForURL((url) => !url.pathname.startsWith("/login") || url.pathname.startsWith("/login/mfa"), {
    timeout: 20000,
  }).then(() => "ok").catch(() => "fica");
  const foi = await destino;
  if (foi === "ok") return;
  const alerta = (await page.locator("[role='alert']").allInnerTexts().catch(() => [])).join(" ");
  if (/muitas tentativas/i.test(alerta)) throw new Error("Login limitado. Aguarde e rode o auth de novo.");
  if (/incorretos/i.test(alerta)) throw new Error("credencial recusada");
  throw new Error(alerta.trim() || "login não saiu da tela");
}

async function concluirMfa(page, secret) {
  if (!page.url().includes("/login/mfa")) return;
  if (!secret) throw new Error("A conta pede verificação e não há segredo local para completar.");
  for (let attempt = 0; attempt < 2; attempt++) {
    const espera = msUntilNextTotpWindow();
    if (espera < 3000) await page.waitForTimeout(espera + 200);
    const code = generateTotp(secret);
    const first = page.locator('input[aria-label="Dígito 1"]');
    await first.click();
    await page.keyboard.type(code, { delay: 40 });
    const foi = await page.waitForURL((url) => url.pathname.startsWith("/app"), { timeout: 8000 }).then(() => true).catch(() => false);
    if (foi) return;
    await page.waitForTimeout(msUntilNextTotpWindow() + 200);
  }
  throw new Error("A verificação em duas etapas não aceitou o código.");
}

async function main() {
  const tentativas = [];
  if (config.user && config.password) tentativas.push({ user: config.user, password: config.password, totp: "", origem: "env" });
  const seed = credencialDoSeed();
  if (seed) tentativas.push({ ...seed, origem: "seed" });
  if (!tentativas.length) {
    console.error("Sem credencial local. Defina OWNER_EMAIL no .env.local ou rode o seed de e2e.");
    process.exit(1);
  }

  ensureDirs(config.paths.authDir);
  log("TUTORIAL", `autenticando em ${config.baseUrl}`);

  const browser = await launchBrowser({ headless: true, slowMo: 0 });
  const context = await newContext(browser);
  const page = await context.newPage();

  try {
    let entrou = null;
    for (const cred of tentativas) {
      try {
        await preencherLogin(page, cred.user, cred.password);
        await concluirMfa(page, cred.totp);
        entrou = cred.origem;
        break;
      } catch (err) {
        if (String(err.message) !== "credencial recusada") throw err;
        log("TUTORIAL", `credencial ${cred.origem} recusada`);
      }
    }
    if (!entrou) throw new Error("Nenhuma credencial local entrou.");
    if (!page.url().includes("/app")) {
      await page.goto("/app/settings/mcp", { waitUntil: "domcontentloaded", timeout: 60000 });
    }
    const bloqueado = page.url().includes("/403") || page.url().includes("/login");
    if (bloqueado) throw new Error("A conta entrou, mas não abre a tela de MCP.");
    await context.storageState({ path: config.paths.storageState });
    log("TUTORIAL", `autenticação OK (${entrou})`);
    log("TUTORIAL", `storageState → ${config.paths.storageState}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
