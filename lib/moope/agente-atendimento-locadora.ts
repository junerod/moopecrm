/**
 * Agente padrão "Atendimento locadora" — pelo caminho que já existe
 * (ai_agents + ai_agent_versions). Sem runtime novo, sem segundo WhatsApp.
 *
 * Idempotente: se o agente já existe, devolve. Se o default do onboarding
 * ainda é o texto de loja, adapta. Não publica dois no mesmo canal.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { listSelectableChannels } from "@/lib/channels/selectable";
import { escolherModeloDoProvedor } from "@/lib/ai/agents/escolher-modelo";
import { catalogoComHandler } from "@/lib/ai/agents/capacidades-padrao";
import { ligarPacote, TETO_TOOLS_POR_AGENTE } from "@/lib/mcp/tools/selecao-por-pacote";
import { carregarConexaoLocadora } from "@/lib/moope/cliente-locadora";
import {
  DESCRICAO_EXEMPLO_LOCADORA,
  FERRAMENTAS_EXEMPLO_LOCADORA,
  FERRAMENTAS_OPERADOR_EXEMPLO_LOCADORA,
  HANDOFF_EXEMPLO_LOCADORA,
  PROMPT_EXEMPLO_LOCADORA,
  ehNomeDoExemploLocadora,
  ferramentasDoExemploEstaoPeladas,
  promptDoExemploEstaPelado,
} from "@/lib/moope/exemplo-assistente-locadora";

export const NOME_AGENTE_ATENDIMENTO_LOCADORA = "Atendimento locadora";

export const VOZ_ATENDIMENTO_LOCADORA =
  "Você atende o WhatsApp da locadora. Fale curto. NUNCA invente valor, placa, boleto, link ou lista de carro.\n" +
  "TODA conversa: moope_get_atendimento e lookup pelo telefone (locatário, depois investidor).\n" +
  "ACHOU locatário: menu só se ela ainda não pediu nada (texto `menu` do MOOPE). Pedido (boleto, contrato, CRLV, socorro, troca, revisão): retrato e só o que vier em `pode`. Se `preventiva` estiver no retrato, informe placa/serviço/prazo que vierem lá. Sem preventiva no retrato, não invente revisão. Sem link / socorro / troca / arquivo → humano.\n" +
  "ACHOU investidor: retrato do investidor. Portal e último período. Sem PDF.\n" +
  "DISSE que é locatário/investidor mas o telefone não casou: peça CPF ou placa UMA vez. Depois disso, se não achar, humano.\n" +
  "NÃO ACHOU e NÃO disse que é cliente: NÃO mande o menu. NÃO peça CPF. Pode ser fornecedor, financeiro ou suporte.\n" +
  "Siga `desconhecido` do atendimento:\n" +
  "- passar: não escreva. crm_request_human_handoff agora.\n" +
  "- perguntar: uma frase (Quer falar com a equipe?). Se sim ou silêncio, handoff.\n" +
  "- oferta: pediu alugar, carro, elétrico, valores, datas ou veio da página de ofertas → moope_listar_oferta e, se houver período, moope_consultar_disponibilidade (inicio, fim e, se citou o carro, q com esse nome). Liste o que voltou. Não pergunte se pode confirmar a disponibilidade. Sem sim ou não nas datas: passe a lista e chame a equipe com as datas já ditas. Fale valor_diario, valor_semanal e valor_mensal só quando o número vier. Se ela disse o carro, a retirada e a devolução, chame moope_consultar_cotacao e copie diárias, dia a dia, total, Pix e desconto. Não multiplique diária por dias. Não calcule Pix nem desconto. Se vier km_limitado, fale o valor, os km inclusos e o km a mais. Se vier pacote_horas, fale o valor, as horas, os km inclusos e o km a mais. Sem o campo, não invente. Mensal vazio não vira número. Indisponível: ofereça só alternativas e, se vier volta_em, diga esse dia. Pediu para N pessoas: mande lugares=N e fale só quem tem lugares na ficha. ALUGADO: avise e, se vier volta_em, diga o dia; senão ofereça avisar quando liberar. Elétrico: chame com propulsao=eletrico. Siga oferta_fazer do moope_get_atendimento. Qualquer outro assunto: igual passar.\n" +
  "Não diga que mexeu em CRM, funil ou sistema.";

export type OrigemDoAgente = "existente" | "adaptado" | "criado";
export type StatusDoAgente = "published" | "draft";
export type MotivoRascunho = "no_channel" | "sem_chave" | "canal_ocupado" | "no_model";

export interface ResultadoAgenteLocadora {
  ok: boolean;
  agent_id?: string;
  status?: StatusDoAgente;
  origem?: OrigemDoAgente;
  motivo?: MotivoRascunho | "nao_e_locadora";
}

function provedorDaInstalacao(settings: unknown): string {
  const llm = (settings as { llm?: unknown } | null)?.llm;
  const provider = (llm as { provider?: unknown } | null | undefined)?.provider;
  return typeof provider === "string" && provider.trim() !== "" ? provider : "anthropic";
}

export function promptEhPadraoDeLoja(prompt: string | null | undefined): boolean {
  if (!prompt) return true;
  return prompt.startsWith("Você atende os clientes de");
}

/**
 * O WhatsApp lê a gestão. Estas tools existiam só no copiloto humano
 * (`operator_tool_ids`) e no pacote "organizar" — o conversador ligava
 * só "atender" e o prompt pedia `moope_get_retrato` que o turno não tinha.
 */
export const TOOLS_MOOPE_NO_WHATSAPP = [
  "moope_lookup_locatario",
  "moope_get_atendimento",
  "moope_get_retrato",
  "moope_lookup_investidor",
  "moope_get_retrato_investidor",
  "moope_listar_oferta",
  "moope_consultar_disponibilidade",
  "moope_consultar_cotacao",
  "moope_obter_segunda_via",
  "moope_consultar_financeiro",
] as const;

export function toolIdsDoConversadorLocadora(): string[] {
  const atender = ligarPacote([], catalogoComHandler(), "atender");
  return [...new Set([...TOOLS_MOOPE_NO_WHATSAPP, ...atender])].slice(
    0,
    TETO_TOOLS_POR_AGENTE,
  );
}

async function funisDaLocadora(admin: SupabaseClient, orgId: string): Promise<string[]> {
  const { data } = await admin
    .from("crm_pipelines")
    .select("id, name")
    .eq("organization_id", orgId)
    .eq("is_archived", false)
    .in("name", ["Locatários", "Cobrança"]);
  const ids = (data ?? [])
    .map((p) => (p as { id: string }).id)
    .filter(Boolean);
  if (ids.length > 0) return ids;
  const { data: def } = await admin
    .from("crm_pipelines")
    .select("id")
    .eq("organization_id", orgId)
    .eq("is_default", true)
    .eq("is_archived", false)
    .maybeSingle();
  return def?.id ? [def.id as string] : [];
}

async function canalLivre(
  admin: SupabaseClient,
  orgId: string,
  canalId: string,
  excetoAgentId?: string,
): Promise<boolean> {
  const { data } = await admin
    .from("ai_agents")
    .select("id, published_version_id")
    .eq("organization_id", orgId)
    .is("archived_at", null);
  const agentes = (data ?? []) as Array<{ id: string; published_version_id: string | null }>;
  for (const a of agentes) {
    if (!a.published_version_id) continue;
    if (excetoAgentId && a.id === excetoAgentId) continue;
    const { data: v } = await admin
      .from("ai_agent_versions")
      .select("channel_session_id, status")
      .eq("id", a.published_version_id)
      .eq("organization_id", orgId)
      .maybeSingle();
    const ver = v as { channel_session_id?: string; status?: string } | null;
    if (ver?.status === "published" && ver.channel_session_id === canalId) {
      return false;
    }
  }
  return true;
}

async function resolverPublicacao(
  admin: SupabaseClient,
  orgId: string,
  excetoAgentId?: string,
): Promise<{
  publicar: boolean;
  motivo?: MotivoRascunho;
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
  const provider = provedorDaInstalacao(org?.settings);
  const { data: modelos } = await admin
    .from("ai_models")
    .select(
      "model_id, is_default_for_provider, supports_tools, input_price_per_million_cents, output_price_per_million_cents",
    )
    .eq("provider", provider)
    .is("deprecated_at", null);
  const escolha = escolherModeloDoProvedor(
    (modelos ?? []) as Parameters<typeof escolherModeloDoProvedor>[0],
  );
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
  // Só a chave da empresa, em Credenciais. A chave da instalação não publica
  // este assistente — o token do atendimento não sai da Moope.
  const temChave = Boolean(credentialId);

  if (!(await canalLivre(admin, orgId, canal.id, excetoAgentId))) {
    return {
      publicar: false,
      motivo: "canal_ocupado",
      canalId: canal.id,
      provider,
      modelId: escolha.escolhido ? escolha.modelId : null,
      credentialId,
    };
  }
  if (!escolha.escolhido) {
    return { publicar: false, motivo: "no_model", canalId: canal.id, provider, modelId: null, credentialId };
  }
  if (!temChave) {
    return {
      publicar: false,
      motivo: "sem_chave",
      canalId: canal.id,
      provider,
      modelId: escolha.modelId,
      credentialId,
    };
  }
  return {
    publicar: true,
    canalId: canal.id,
    provider,
    modelId: escolha.modelId,
    credentialId,
  };
}

function camposDaVersao(base: {
  orgId: string;
  agentId: string;
  userId: string;
  versionNumber: number;
  pipelineIds: string[];
  pub: Awaited<ReturnType<typeof resolverPublicacao>>;
}) {
  if (!base.pub.canalId || !base.pub.modelId) return null;
  return {
    organization_id: base.orgId,
    agent_id: base.agentId,
    version_number: base.versionNumber,
    system_prompt: PROMPT_EXEMPLO_LOCADORA,
    provider: base.pub.provider,
    model: base.pub.modelId,
    credential_id: base.pub.credentialId,
    tool_ids: [...FERRAMENTAS_EXEMPLO_LOCADORA],
    operator_enabled: true,
    operator_model: null,
    operator_tool_ids: [...FERRAMENTAS_OPERADOR_EXEMPLO_LOCADORA],
    handoff_keywords: [...HANDOFF_EXEMPLO_LOCADORA],
    handoff_tool_enabled: true,
    split_messages: true,
    split_max_chars: 480,
    cases_enabled: false,
    trigger_config: {
      events: ["message"],
      filters: {
        ignore_groups: true,
        ignore_self: true,
        keyword_regex: null,
        business_hours: null,
      },
      concurrency: "one_per_conversation",
    },
    pipeline_ids: base.pipelineIds,
    channel_session_id: base.pub.canalId,
    followup: { enabled: false, flow_pointer_ids: [] },
    status: base.pub.publicar ? "published" : "draft",
    published_at: base.pub.publicar ? new Date().toISOString() : null,
    created_by: base.userId,
  };
}

export async function garantirAgenteAtendimentoLocadora(
  admin: SupabaseClient,
  orgId: string,
  userId: string,
): Promise<ResultadoAgenteLocadora> {
  const conn = await carregarConexaoLocadora(admin, orgId);
  if (!conn) return { ok: false, motivo: "nao_e_locadora" };

  const { data: porNome } = await admin
    .from("ai_agents")
    .select("id, published_version_id")
    .eq("organization_id", orgId)
    .eq("name", NOME_AGENTE_ATENDIMENTO_LOCADORA)
    .is("archived_at", null)
    .maybeSingle();
  if (porNome) {
    const agente = porNome as { id: string; published_version_id: string | null };
    const { data: maxRow } = await admin
      .from("ai_agent_versions")
      .select("system_prompt, version_number")
      .eq("agent_id", agente.id)
      .eq("organization_id", orgId)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();
    const linha = maxRow as { system_prompt?: string; version_number?: number } | null;
    // Texto que a locadora já escreveu fica. Ligar agora não publica outro por cima.
    if (linha && !promptDoExemploEstaPelado(linha.system_prompt)) {
      return {
        ok: true,
        agent_id: agente.id,
        status: agente.published_version_id ? "published" : "draft",
        origem: "existente",
      };
    }
    const next = (linha?.version_number ?? 0) + 1;
    return gravarVersao(admin, orgId, userId, agente.id, next, "existente");
  }

  const { data: def } = await admin
    .from("ai_agents")
    .select("id, published_version_id, system_prompt, name, is_default")
    .eq("organization_id", orgId)
    .eq("is_default", true)
    .is("archived_at", null)
    .maybeSingle();

  const defaultRow = def as {
    id: string;
    published_version_id: string | null;
    system_prompt: string | null;
    name: string;
  } | null;

  let promptAtual = defaultRow?.system_prompt ?? null;
  if (defaultRow?.published_version_id) {
    const { data: v } = await admin
      .from("ai_agent_versions")
      .select("system_prompt")
      .eq("id", defaultRow.published_version_id)
      .maybeSingle();
    if (typeof (v as { system_prompt?: string } | null)?.system_prompt === "string") {
      promptAtual = (v as { system_prompt: string }).system_prompt;
    }
  }

  if (defaultRow && promptEhPadraoDeLoja(promptAtual)) {
    return adaptarDefault(admin, orgId, userId, defaultRow.id);
  }

  return criarNovo(admin, orgId, userId, !defaultRow);
}

async function adaptarDefault(
  admin: SupabaseClient,
  orgId: string,
  userId: string,
  agentId: string,
): Promise<ResultadoAgenteLocadora> {
  await admin
    .from("ai_agents")
    .update({
      name: NOME_AGENTE_ATENDIMENTO_LOCADORA,
      description: DESCRICAO_EXEMPLO_LOCADORA,
      system_prompt: PROMPT_EXEMPLO_LOCADORA,
      kind: "mcp_agent",
    })
    .eq("id", agentId)
    .eq("organization_id", orgId);

  const { data: maxRow } = await admin
    .from("ai_agent_versions")
    .select("version_number")
    .eq("agent_id", agentId)
    .eq("organization_id", orgId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const next = ((maxRow as { version_number?: number } | null)?.version_number ?? 0) + 1;
  return gravarVersao(admin, orgId, userId, agentId, next, "adaptado");
}

async function criarNovo(
  admin: SupabaseClient,
  orgId: string,
  userId: string,
  viraDefault: boolean,
): Promise<ResultadoAgenteLocadora> {
  const { data: agent, error } = await admin
    .from("ai_agents")
    .insert({
      organization_id: orgId,
      name: NOME_AGENTE_ATENDIMENTO_LOCADORA,
      description: DESCRICAO_EXEMPLO_LOCADORA,
      system_prompt: PROMPT_EXEMPLO_LOCADORA,
      kind: "mcp_agent",
      is_default: viraDefault,
      is_active: true,
      created_by: userId,
    })
    .select("id")
    .single();
  if (error || !agent) return { ok: false, motivo: "nao_e_locadora" };
  return gravarVersao(admin, orgId, userId, (agent as { id: string }).id, 1, "criado");
}

async function gravarVersao(
  admin: SupabaseClient,
  orgId: string,
  userId: string,
  agentId: string,
  versionNumber: number,
  origem: OrigemDoAgente,
): Promise<ResultadoAgenteLocadora> {
  const pub = await resolverPublicacao(admin, orgId, agentId);
  const pipelineIds = await funisDaLocadora(admin, orgId);
  const campos = camposDaVersao({
    orgId,
    agentId,
    userId,
    versionNumber,
    pipelineIds,
    pub,
  });
  if (!campos) {
    return { ok: true, agent_id: agentId, status: "draft", origem, motivo: pub.motivo ?? "no_channel" };
  }

  const { data: version, error } = await admin
    .from("ai_agent_versions")
    .insert(campos as never)
    .select("id")
    .single();
  if (error || !version) {
    return { ok: true, agent_id: agentId, status: "draft", origem, motivo: pub.motivo ?? "no_channel" };
  }

  await admin
    .from("ai_agents")
    .update({
      system_prompt: PROMPT_EXEMPLO_LOCADORA,
      description: DESCRICAO_EXEMPLO_LOCADORA,
    })
    .eq("id", agentId)
    .eq("organization_id", orgId);

  if (pub.publicar) {
    await admin
      .from("ai_agents")
      .update({ published_version_id: (version as { id: string }).id, is_active: true })
      .eq("id", agentId)
      .eq("organization_id", orgId);
    return { ok: true, agent_id: agentId, status: "published", origem };
  }

  return { ok: true, agent_id: agentId, status: "draft", origem, motivo: pub.motivo };
}

/**
 * Abriu a ficha e ela ainda está no texto genérico, ou sem consulta nenhuma.
 * Grava o exemplo uma vez. Versão que o dono já escreveu não é tocada.
 */
export async function preencherExemploSePelado(
  admin: SupabaseClient,
  orgId: string,
  userId: string,
  agentId: string,
): Promise<boolean> {
  const { data: agent } = await admin
    .from("ai_agents")
    .select("id, name")
    .eq("organization_id", orgId)
    .eq("id", agentId)
    .is("archived_at", null)
    .maybeSingle();
  const nome = (agent as { name?: string } | null)?.name;
  if (!ehNomeDoExemploLocadora(nome)) return false;

  const { data: ver } = await admin
    .from("ai_agent_versions")
    .select("system_prompt, tool_ids, version_number")
    .eq("organization_id", orgId)
    .eq("agent_id", agentId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const linha = ver as { system_prompt?: string; tool_ids?: string[]; version_number?: number } | null;
  const pelado =
    !linha ||
    promptDoExemploEstaPelado(linha.system_prompt) ||
    ferramentasDoExemploEstaoPeladas(linha.tool_ids);
  if (!pelado) return false;

  const next = (linha?.version_number ?? 0) + 1;
  const r = await gravarVersao(admin, orgId, userId, agentId, next, "existente");
  // Sem canal ou sem modelo a versão não entra. `ok` continua verdadeiro
  // para não derrubar a ficha; aqui só conta o que de fato foi gravado.
  return r.ok && r.motivo !== "no_channel" && r.motivo !== "no_model";
}
