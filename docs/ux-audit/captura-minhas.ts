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
    .select("id, contacts:contact_id(name)")
    .eq("organization_id", creds.org_id)
    .eq("assigned_to_user_id", creds.users.manager ? undefined : undefined);

  const { data: marina } = await admin
    .from("contacts")
    .select("id")
    .eq("organization_id", creds.org_id)
    .eq("name", "Marina Souza")
    .maybeSingle();

  let convId: string | undefined;
  if (marina) {
    const { data: c } = await admin
      .from("conversations")
      .select("id")
      .eq("organization_id", creds.org_id)
      .eq("contact_id", (marina as { id: string }).id)
      .limit(1)
      .maybeSingle();
    convId = (c as { id?: string } | null)?.id;
  }

  const APP = process.env.UX_AUDIT_URL ?? "http://127.0.0.1:3010";
  const b = await chromium.launch({ headless: true });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(`${APP}/login`, { waitUntil: "networkidle" });
  await p.locator("#email").fill(creds.users.manager!.email);
  await p.locator("#password").fill(creds.password);
  await p.getByRole("button", { name: /entrar/i }).click();
  await p.waitForURL(/\/app/, { timeout: 45_000 });

  await p.goto(`${APP}/app/inbox?filter=mine`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1200);
  const minhas = p.getByRole("tab", { name: /minhas/i }).first();
  if (await minhas.count()) await minhas.click();
  await p.waitForTimeout(800);
  await p.screenshot({ path: "docs/ux-audit/screenshots/03-inbox/inbox-minhas-desktop-1440.png" });

  if (convId) {
    await p.goto(`${APP}/app/inbox/${convId}`, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(1800);
    await p.screenshot({ path: "docs/ux-audit/screenshots/03-inbox/inbox-marina-desktop-1440.png" });
    await p.screenshot({ path: "docs/ux-audit/screenshots/04-cockpit/inbox-cockpit-marina.png" });
  }
  void data;
  await b.close();
  console.log("minhas_ok", convId);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
