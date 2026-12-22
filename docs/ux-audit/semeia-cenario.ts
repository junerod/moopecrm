/**
 * Semeia um cenário comercial REALISTA no Supabase LOCAL (54321).
 * Não toca WAHA, QR, sessão WORKING nem produção.
 */
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";

const creds = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), ".e2e-creds.json"), "utf8"),
) as {
  org_id: string;
  users: Record<string, { id: string; email: string }>;
};

const dest = credenciaisSupabaseDeTeste();
if (!dest.url.startsWith("http://127.0.0.1") && !dest.url.startsWith("http://localhost")) {
  throw new Error(`recusado: destino não é local (${dest.url})`);
}

const admin = createClient(dest.url, dest.serviceRole, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ORG = creds.org_id;
const OWNER = creds.users.manager?.id ?? creds.users.admin!.id;
const MARCA = "uxaudit2026";

async function sessao(): Promise<string> {
  const { data } = await admin
    .from("channel_sessions")
    .select("id")
    .eq("organization_id", ORG)
    .limit(1)
    .maybeSingle();
  if (data?.id) return data.id as string;
  const { data: criada, error } = await admin
    .from("channel_sessions")
    .insert({
      organization_id: ORG,
      waha_session_name: `ux-audit-${MARCA}`,
      webhook_secret_encrypted: "ux-audit",
      provider: "waha",
      status: "WORKING",
      display_name: "WhatsApp loja",
    })
    .select("id")
    .single();
  if (error || !criada) throw new Error(`session: ${error?.message}`);
  return (criada as { id: string }).id;
}

async function funil() {
  const { data, error } = await admin
    .from("crm_pipelines")
    .select("id, name, crm_stages(id, name, position, is_won, is_lost, is_archived)")
    .eq("organization_id", ORG)
    .eq("is_archived", false)
    .order("is_default", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) throw new Error(`funil: ${error?.message ?? "nenhum"}`);
  const stages = (
    data as {
      crm_stages: Array<{
        id: string;
        name: string;
        position: number;
        is_won: boolean;
        is_lost: boolean;
        is_archived: boolean;
      }>;
    }
  ).crm_stages
    .filter((s) => !s.is_won && !s.is_lost && !s.is_archived)
    .sort((a, b) => a.position - b.position);
  return { id: (data as { id: string }).id, name: (data as { name: string }).name, stages };
}

async function main() {
  const sessionId = await sessao();
  const f = await funil();
  const agora = new Date();

  const pessoas = [
    {
      name: "Marina Souza",
      phone: "+5548999100101",
      papel: "lead" as const,
      preview: "Quero um Onix pra sexta",
      msgs: [
        { dir: "inbound", body: "Oi, vocês têm Onix automático pra sexta?" },
        { dir: "outbound", body: "Temos sim, Marina. Fica R$ 189 o dia, com proteção básica." },
        { dir: "inbound", body: "Fecha pra mim então. Qual documento preciso levar?" },
      ],
      lead: { title: "Onix sexta — Marina Souza", stage: 1, temp: "quente" },
    },
    {
      name: "Auto Locação Veículos",
      phone: "+553599046506",
      papel: "cliente" as const,
      preview: "Precisa renovar o contrato",
      msgs: [
        { dir: "inbound", body: "Bom dia. Precisamos renovar a frota de 8 carros." },
        { dir: "outbound", body: "Perfeito. Te mando a proposta ainda hoje." },
      ],
      lead: { title: "Renovação frota — Auto Locação", stage: 2, temp: "morno" },
    },
    {
      name: "TEC Paulo",
      phone: "+5548999100102",
      papel: "equipe" as const,
      preview: "Já liguei no boleto",
      msgs: [{ dir: "inbound", body: "Já liguei no boleto do cliente das 14h." }],
      lead: null,
    },
    {
      name: "Carlos Mendes",
      phone: "+5548999100103",
      papel: null,
      preview: "Quanto custa a diária?",
      msgs: [
        { dir: "inbound", body: "Quanto custa a diária do HB20?" },
        { dir: "outbound", body: "R$ 149 o dia útil, Carlos. Quer que eu reserve?" },
      ],
      lead: { title: "HB20 — Carlos Mendes", stage: 0, temp: "frio" },
    },
  ];

  for (const p of pessoas) {
    const { data: existente } = await admin
      .from("contacts")
      .select("id")
      .eq("organization_id", ORG)
      .eq("phone_number", p.phone)
      .maybeSingle();

    let contactId = (existente as { id?: string } | null)?.id;
    if (!contactId) {
      const { data: c, error } = await admin
        .from("contacts")
        .insert({
          organization_id: ORG,
          name: p.name,
          display_name: p.name,
          phone_number: p.phone,
          papel: p.papel,
        })
        .select("id")
        .single();
      if (error || !c) {
        const semPapel = await admin
          .from("contacts")
          .insert({
            organization_id: ORG,
            name: p.name,
            display_name: p.name,
            phone_number: p.phone,
          })
          .select("id")
          .single();
        if (semPapel.error || !semPapel.data) throw new Error(`contact ${p.name}: ${error?.message ?? semPapel.error?.message}`);
        contactId = (semPapel.data as { id: string }).id;
      } else {
        contactId = (c as { id: string }).id;
      }
    }

    const { data: convExist } = await admin
      .from("conversations")
      .select("id")
      .eq("organization_id", ORG)
      .eq("contact_id", contactId)
      .limit(1)
      .maybeSingle();

    let convId = (convExist as { id?: string } | null)?.id;
    if (!convId) {
      const { data: conv, error } = await admin
        .from("conversations")
        .insert({
          organization_id: ORG,
          contact_id: contactId,
          channel_session_id: sessionId,
          status: "open",
          assigned_to_user_id: OWNER,
          last_message_preview: p.preview,
          last_message_at: agora.toISOString(),
          last_inbound_at: agora.toISOString(),
        })
        .select("id")
        .single();
      if (error || !conv) throw new Error(`conv ${p.name}: ${error?.message}`);
      convId = (conv as { id: string }).id;

      for (const m of p.msgs) {
        const { error: em } = await admin.from("messages").insert({
          organization_id: ORG,
          conversation_id: convId,
          channel_session_id: sessionId,
          contact_id: contactId,
          type: "text",
          direction: m.dir,
          body: m.body,
          status: m.dir === "outbound" ? "read" : "delivered",
        });
        if (em) throw new Error(`msg ${p.name}: ${em.message}`);
      }
    }

    if (p.lead) {
      const stage = f.stages[Math.min(p.lead.stage, f.stages.length - 1)]!;
      const { data: leadExist } = await admin
        .from("crm_leads")
        .select("id")
        .eq("organization_id", ORG)
        .eq("contact_id", contactId)
        .eq("status", "open")
        .maybeSingle();
      if (!leadExist) {
        const row: Record<string, unknown> = {
          organization_id: ORG,
          contact_id: contactId,
          pipeline_id: f.id,
          stage_id: stage.id,
          title: p.lead.title,
          source: "whatsapp",
          owner_user_id: OWNER,
          owner_kind: "user",
          status: "open",
        };
        const { error } = await admin.from("crm_leads").insert(row);
        if (error) {
          delete row.temperatura;
          const retry = await admin.from("crm_leads").insert(row);
          if (retry.error) throw new Error(`lead ${p.name}: ${retry.error.message}`);
        } else {
          await admin
            .from("crm_leads")
            .update({ temperatura: p.lead.temp })
            .eq("organization_id", ORG)
            .eq("contact_id", contactId)
            .eq("status", "open");
        }
      }
    }
  }

  const { count } = await admin
    .from("ai_knowledge_sources")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ORG);
  if ((count ?? 0) === 0) {
    await admin.from("ai_knowledge_sources").insert({
      organization_id: ORG,
      title: "Tabela de diárias 2026",
      kind: "text",
      status: "ready",
    });
  }

  const manifesto = {
    org_id: ORG,
    pipeline: f.name,
    pipeline_id: f.id,
    session_id: sessionId,
    destino: dest.url,
  };
  fs.mkdirSync(path.join(process.cwd(), "docs/ux-audit"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "docs/ux-audit/.cenario-local.json"),
    JSON.stringify(manifesto, null, 2),
  );
  console.log("cenario_ok", f.name, "stages", f.stages.map((s) => s.name).join(" / "));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
