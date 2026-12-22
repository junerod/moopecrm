import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "@playwright/test";
import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";

async function main() {
  const dest = credenciaisSupabaseDeTeste();
  const creds = JSON.parse(fs.readFileSync(".e2e-creds.json", "utf8")) as {
    org_id: string;
    password: string;
    users: Record<string, { email: string }>;
  };
  const admin = createClient(dest.url, dest.serviceRole, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await admin
    .from("conversations")
    .select("id")
    .eq("organization_id", creds.org_id)
    .order("last_message_at", { ascending: false })
    .limit(1);
  const id = data?.[0]?.id;
  if (!id) throw new Error("sem conversa");

  const APP = process.env.UX_AUDIT_URL ?? "http://127.0.0.1:3010";
  const b = await chromium.launch({ headless: true });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(`${APP}/login`, { waitUntil: "networkidle" });
  await p.locator("#email").fill(creds.users.manager!.email);
  await p.locator("#password").fill(creds.password);
  await p.getByRole("button", { name: /entrar/i }).click();
  await p.waitForURL(/\/app/, { timeout: 45_000 });
  await p.goto(`${APP}/app/inbox/${id}`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1600);
  await p.screenshot({ path: "docs/ux-audit/screenshots/03-inbox/inbox-conversa-desktop-1440.png" });
  await p.screenshot({ path: "docs/ux-audit/screenshots/04-cockpit/inbox-cockpit-desktop.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${APP}/app/inbox/${id}`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "docs/ux-audit/screenshots/13-mobile/inbox-mobile-conversa.png" });
  const ficha = p.getByRole("button", { name: /ficha/i }).first();
  if (await ficha.count()) {
    await ficha.click();
    await p.waitForTimeout(700);
    await p.screenshot({ path: "docs/ux-audit/screenshots/13-mobile/inbox-mobile-ficha.png" });
  }
  await b.close();
  console.log("inbox_ok", id);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
