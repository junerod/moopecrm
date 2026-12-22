/**
 * Lê o estado das orgs no Supabase local. Não imprime secrets.
 * clone de tenant vivo — não usar para onboarding/reset
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CLONE = "8f4b9d4d-e9a2-49ff-8e48-b5001b3fae88";

function envLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
  }
  return out;
}

async function counts(
  admin: ReturnType<typeof createClient>,
  orgId: string,
): Promise<Record<string, number>> {
  const tabelas = [
    "contacts",
    "conversations",
    "messages",
    "crm_leads",
    "crm_pipelines",
    "channel_sessions",
  ] as const;
  const out: Record<string, number> = {};
  for (const t of tabelas) {
    const { count, error } = await admin
      .from(t)
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId);
    if (error) throw new Error(`${t}: ${error.message}`);
    out[t] = count ?? 0;
  }
  return out;
}

async function main() {
  const env = envLocal();
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!url.includes("127.0.0.1") && !url.includes("localhost")) {
    throw new Error("recusado: SUPABASE não é local");
  }
  const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

  const { data: orgs, error } = await admin
    .from("organizations")
    .select("id, slug, display_name, legal_name, onboarded_at, settings")
    .order("created_at", { ascending: false });
  if (error) throw error;

  for (const o of orgs ?? []) {
    const c = await counts(admin, o.id);
    const settings = (o.settings ?? {}) as {
      perfil_do_negocio?: { id?: string; version?: string; subtype?: string };
      crm?: { inbound_pipeline_id?: string };
    };
    const { data: pipes } = await admin
      .from("crm_pipelines")
      .select("id, name, is_default, settings")
      .eq("organization_id", o.id);
    const { data: sessions } = await admin
      .from("channel_sessions")
      .select("id, waha_session_name, status, phone_number, last_status_change_at")
      .eq("organization_id", o.id);
    console.log(
      JSON.stringify(
        {
          id: o.id,
          slug: o.slug,
          display_name: o.display_name,
          legal_name: o.legal_name,
          onboarded_at: o.onboarded_at,
          is_clone: o.id === CLONE,
          perfil: settings.perfil_do_negocio ?? null,
          inbound_pipeline_id: settings.crm?.inbound_pipeline_id ?? null,
          counts: c,
          pipelines: pipes,
          sessions,
        },
        null,
        2,
      ),
    );
    console.log("---");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
