/**
 * Liga e desliga a secretaria do escritório.
 *
 * Não mexe em outro agente. Se o WhatsApp já tem um assistente publicado,
 * não toma o canal: devolve o motivo e deixa o interruptor desligado.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { escolherModeloDoProvedor } from "@/lib/ai/agents/escolher-modelo";
import { listSelectableChannels } from "@/lib/channels/selectable";
import {
  EXPEDIENTE_PADRAO,
  MODELO_DA_SECRETARIA,
  NOME_AGENTE_SECRETARIA,
  PROMPT_DA_SECRETARIA,
  escolherModeloBarato,
  type ConfigDaSecretaria,
} from "@/lib/escritorio/secretaria";

export type MotivoDaSecretaria =
  | "nao_e_escritorio"
  | "no_channel"
  | "canal_ocupado"
  | "sem_chave"
  | "no_model";

export interface ResultadoDaSecretaria {
  ok: boolean;
  agentId?: string;
  motivo?: MotivoDaSecretaria;
}

const FERRAMENTAS = [
  "crm_find_free_slots",
  "crm_list_appointments",
  "crm_book_appointment",
  "crm_request_human_handoff",
] as const;

export async function ligarSecretariaDoEscritorio(
  admin: SupabaseClient,
  orgId: string,
  userId: string,
  config: ConfigDaSecretaria,
): Promise<ResultadoDaSecretaria> {
  const { data: conexao } = await admin
    .from("moope_connections")
    .select("kind, status")
    .eq("organization_id", orgId)
    .eq("status", "active")
    .maybeSingle();
  if (conexao?.kind !== "juridico") return { ok: false, motivo: "nao_e_escritorio" };

  const { data: existente } = await admin
    .from("ai_agents")
    .select("id")
    .eq("organization_id", orgId)
    .eq("name", NOME_AGENTE_SECRETARIA)
    .is("archived_at", null)
    .maybeSingle();

  let agentId = (existente as { id: string } | null)?.id ?? null;
  if (!agentId) {
    const { data: criado, error } = await admin
      .from("ai_agents")
      .insert({
        organization_id: orgId,
        name: NOME_AGENTE_SECRETARIA,
        description: "Secretaria fora do expediente. Só consulta presencial.",
        system_prompt: PROMPT_DA_SECRETARIA,
        kind: "mcp_agent",
        is_default: false,
        is_active: true,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error || !criado) return { ok: false, motivo: "no_model" };
    agentId = (criado as { id: string }).id;
  }

  const publicacao = await resolver(admin, orgId, agentId);
  if (!publicacao.canalId || !publicacao.modelId) {
    return { ok: false, agentId, motivo: publicacao.motivo ?? "no_channel" };
  }
  if (!publicacao.publicar) {
    return { ok: false, agentId, motivo: publicacao.motivo ?? "canal_ocupado" };
  }

  const { data: maxRow } = await admin
    .from("ai_agent_versions")
    .select("version_number")
    .eq("agent_id", agentId)
    .eq("organization_id", orgId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const next = ((maxRow as { version_number?: number } | null)?.version_number ?? 0) + 1;
  const expediente = config.expediente ?? EXPEDIENTE_PADRAO;

  const { data: version, error } = await admin
    .from("ai_agent_versions")
    .insert({
      organization_id: orgId,
      agent_id: agentId,
      version_number: next,
      system_prompt: PROMPT_DA_SECRETARIA,
      provider: publicacao.provider,
      model: publicacao.modelId,
      credential_id: publicacao.credentialId,
      tool_ids: [...FERRAMENTAS],
      operator_enabled: false,
      operator_model: null,
      operator_tool_ids: [],
      handoff_keywords: ["advogado", "parecer", "processo", "sentença", "honorário"],
      handoff_tool_enabled: true,
      split_messages: true,
      split_max_chars: 360,
      cases_enabled: false,
      trigger_config: {
        events: ["message"],
        filters: {
          ignore_groups: true,
          ignore_self: true,
          keyword_regex: null,
          business_hours: null,
          secretaria_fora_do_expediente: expediente,
        },
        concurrency: "one_per_conversation",
      },
      pipeline_ids: [],
      channel_session_id: publicacao.canalId,
      followup: { enabled: false, flow_pointer_ids: [] },
      status: "published",
      published_at: new Date().toISOString(),
      created_by: userId,
    })
    .select("id")
    .single();
  if (error || !version) return { ok: false, agentId, motivo: "no_model" };

  await admin
    .from("ai_agents")
    .update({
      system_prompt: PROMPT_DA_SECRETARIA,
      description: "Secretaria fora do expediente. Só consulta presencial.",
      is_active: true,
      published_version_id: (version as { id: string }).id,
    })
    .eq("id", agentId)
    .eq("organization_id", orgId);

  return { ok: true, agentId };
}

export async function desligarSecretariaDoEscritorio(
  admin: SupabaseClient,
  orgId: string,
): Promise<void> {
  const { data } = await admin
    .from("ai_agents")
    .select("id")
    .eq("organization_id", orgId)
    .eq("name", NOME_AGENTE_SECRETARIA)
    .is("archived_at", null)
    .maybeSingle();
  const agentId = (data as { id: string } | null)?.id;
  if (!agentId) return;
  await admin
    .from("ai_agents")
    .update({ published_version_id: null, is_active: false })
    .eq("id", agentId)
    .eq("organization_id", orgId);
}

async function resolver(
  admin: SupabaseClient,
  orgId: string,
  agentId: string,
): Promise<{
  publicar: boolean;
  motivo?: MotivoDaSecretaria;
  canalId: string | null;
  provider: string;
  modelId: string | null;
  credentialId: string | null;
}> {
  let canais;
  try {
    canais = await listSelectableChannels(admin, orgId);
  } catch {
    return { publicar: false, motivo: "no_channel", canalId: null, provider: "anthropic", modelId: null, credentialId: null };
  }
  const canal = canais.find((c) => c.status === "WORKING") || canais[0];
  if (!canal) {
    return { publicar: false, motivo: "no_channel", canalId: null, provider: "anthropic", modelId: null, credentialId: null };
  }

  const { data: org } = await admin.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  const llm = (org?.settings as { llm?: { provider?: string } } | null)?.llm;
  const provider = llm?.provider?.trim() || "anthropic";
  const { data: modelos } = await admin
    .from("ai_models")
    .select("model_id, is_default_for_provider, supports_tools, input_price_per_million_cents, output_price_per_million_cents")
    .eq("provider", provider)
    .is("deprecated_at", null);
  const lista = (modelos ?? []) as Array<{
    model_id: string;
    supports_tools?: boolean | null;
    is_default_for_provider?: boolean | null;
  }>;
  const barato = escolherModeloBarato(lista);
  const escolha = escolherModeloDoProvedor(lista);
  const modelId = barato ?? (escolha.escolhido ? escolha.modelId : null);
  if (!modelId) {
    return { publicar: false, motivo: "no_model", canalId: canal.id, provider, modelId: null, credentialId: null };
  }
  if (modelId !== MODELO_DA_SECRETARIA && !barato && !escolha.escolhido) {
    return { publicar: false, motivo: "no_model", canalId: canal.id, provider, modelId: null, credentialId: null };
  }

  const { data: credencial } = await admin
    .from("ai_provider_credentials")
    .select("id")
    .eq("organization_id", orgId)
    .eq("provider", provider)
    .eq("is_active", true)
    .not("validated_at", "is", null)
    .limit(1)
    .maybeSingle();
  const credentialId = (credencial?.id as string | undefined) ?? null;
  if (!credentialId) {
    return { publicar: false, motivo: "sem_chave", canalId: canal.id, provider, modelId, credentialId: null };
  }
  if (!(await canalLivre(admin, orgId, canal.id, agentId))) {
    return { publicar: false, motivo: "canal_ocupado", canalId: canal.id, provider, modelId, credentialId };
  }
  return { publicar: true, canalId: canal.id, provider, modelId, credentialId };
}

async function canalLivre(
  admin: SupabaseClient,
  orgId: string,
  canalId: string,
  excetoAgentId: string,
): Promise<boolean> {
  const { data } = await admin
    .from("ai_agents")
    .select("id, published_version_id")
    .eq("organization_id", orgId)
    .is("archived_at", null);
  for (const a of (data ?? []) as Array<{ id: string; published_version_id: string | null }>) {
    if (!a.published_version_id || a.id === excetoAgentId) continue;
    const { data: v } = await admin
      .from("ai_agent_versions")
      .select("channel_session_id, status")
      .eq("id", a.published_version_id)
      .eq("organization_id", orgId)
      .maybeSingle();
    const ver = v as { channel_session_id?: string; status?: string } | null;
    if (ver?.status === "published" && ver.channel_session_id === canalId) return false;
  }
  return true;
}
