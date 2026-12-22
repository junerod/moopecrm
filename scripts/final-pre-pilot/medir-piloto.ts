/**
 * Mede só a org MOOPE Piloto Local e o clone. Sem secrets.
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

async function main() {
  const env = envLocal();
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!url.includes("127.0.0.1") && !url.includes("localhost")) {
    throw new Error("recusado: SUPABASE não é local");
  }
  const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

  const { data: piloto, error } = await admin
    .from("organizations")
    .select("id, slug, display_name, legal_name, onboarded_at, settings, created_at")
    .eq("display_name", "MOOPE Piloto Local")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!piloto) throw new Error("MOOPE Piloto Local não encontrada");

  const { data: members } = await admin
    .from("user_organizations")
    .select("user_id, role, revoked_at, accepted_at")
    .eq("organization_id", piloto.id);

  const { data: pipes } = await admin
    .from("crm_pipelines")
    .select("id, name, is_default, organization_id")
    .eq("organization_id", piloto.id);

  const { data: stages } = await admin
    .from("crm_stages")
    .select("id, name, position, pipeline_id")
    .in(
      "pipeline_id",
      (pipes ?? []).map((p) => p.id),
    )
    .order("position", { ascending: true });

  const tabelas = [
    "contacts",
    "conversations",
    "messages",
    "crm_leads",
    "channel_sessions",
  ] as const;
  const counts: Record<string, number> = {};
  for (const t of tabelas) {
    const { count } = await admin
      .from(t)
      .select("id", { count: "exact", head: true })
      .eq("organization_id", piloto.id);
    counts[t] = count ?? 0;
  }

  const { data: clone } = await admin
    .from("organizations")
    .select("id, display_name, slug")
    .eq("id", CLONE)
    .maybeSingle();
  const cloneCounts: Record<string, number> = {};
  for (const t of ["contacts", "messages", "channel_sessions"] as const) {
    const { count } = await admin
      .from(t)
      .select("id", { count: "exact", head: true })
      .eq("organization_id", CLONE);
    cloneCounts[t] = count ?? 0;
  }

  const settings = (piloto.settings ?? {}) as {
    perfil_do_negocio?: { id?: string; version?: string; subtype?: string };
    crm?: { inbound_pipeline_id?: string };
  };

  console.log(
    JSON.stringify(
      {
        piloto: {
          id: piloto.id,
          slug: piloto.slug,
          display_name: piloto.display_name,
          legal_name: piloto.legal_name,
          onboarded_at: piloto.onboarded_at,
          created_at: piloto.created_at,
          perfil: settings.perfil_do_negocio ?? null,
          inbound_pipeline_id: settings.crm?.inbound_pipeline_id ?? null,
          counts,
          members,
          pipelines: pipes,
          stages,
          sessionPrefix: `org_${piloto.id.slice(0, 8)}`,
          collidesWithVps: piloto.id.startsWith("8f4b9d4d"),
        },
        clone: {
          id: clone?.id,
          display_name: clone?.display_name,
          slug: clone?.slug,
          counts: cloneCounts,
        },
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
