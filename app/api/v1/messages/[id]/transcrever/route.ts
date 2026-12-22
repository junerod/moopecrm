/**
 * POST /api/v1/messages/:id/transcrever
 *
 * O atendente pede o texto de um áudio recebido. O texto fica na mensagem.
 * Não cria mensagem de saída e não responde quem enviou o áudio.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import type pg from "pg";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { resolveOrgLlmConfig } from "@/lib/agent-engine/edge/llm/credentials";
import { createPool } from "@/lib/agent-engine/db/pool";
import { transcreverAudioOpenAi } from "@/lib/messaging/media/transcription";
import { pedidoDeTranscricao } from "@/lib/messaging/media/transcricao-atendente";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteCtx {
  params: Promise<{ id: string }>;
}

interface Linha {
  id: string;
  organization_id: string;
  direction: string;
  type: string;
  media_mime: string | null;
  media_storage_path: string | null;
  media_derived_status: string | null;
  media_derived_text: string | null;
  revoked_at: string | null;
}

let pool: pg.Pool | null = null;
function poolDaRota(): pg.Pool | null {
  const url = process.env.SUPABASE_DB_URL ?? "";
  if (!url) return null;
  if (!pool) pool = createPool(url);
  return pool;
}

async function chaveOpenAi(orgId: string): Promise<string | null> {
  const plataforma = (process.env.OPENAI_API_KEY ?? "").trim();
  const db = poolDaRota();
  if (!db) return plataforma || null;
  const cfg = {
    openaiApiKey: plataforma || undefined,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    openrouterApiKey: process.env.OPENROUTER_API_KEY,
  };
  try {
    const llm = await resolveOrgLlmConfig(db, cfg, orgId);
    if (llm.provider === "openai" && llm.apiKey) return llm.apiKey;
  } catch {
    /* a chave de conversa pode ser de outro provedor */
  }
  try {
    const oa = await resolveOrgLlmConfig(db, cfg, orgId, { provider: "openai" });
    if (oa.apiKey) return oa.apiKey;
  } catch {
    /* sem credencial OpenAI da organização */
  }
  return plataforma || null;
}

export async function POST(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "messages", modulo: "atendimento", nivel: "opera" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("messages")
    .select(
      "id, organization_id, direction, type, media_mime, media_storage_path, media_derived_status, media_derived_text, revoked_at",
    )
    .eq("id", id)
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (error) return fail("query_failed", "Não deu para ler o áudio.", 500, { requestId });
  const msg = data as Linha | null;
  if (!msg) return fail("not_found", "Áudio não encontrado.", 404, { requestId });

  const pedido = pedidoDeTranscricao(msg);
  if (pedido === "recusar") {
    return fail("nao_e_audio_recebido", "Só áudio recebido pode ser transcrito.", 422, { requestId });
  }
  if (pedido === "pronto") {
    return ok({ texto: msg.media_derived_text, situacao: "pronto" }, { requestId });
  }

  const chave = await chaveOpenAi(authz.org.orgId);
  if (!chave) {
    return fail("sem_chave", "Falta a chave da OpenAI para transcrever.", 422, { requestId });
  }

  const dl = await admin.storage.from("whatsapp-media").download(msg.media_storage_path!);
  if (dl.error || !dl.data) {
    return fail("sem_arquivo", "O áudio não está mais no arquivo.", 422, { requestId });
  }
  const buffer = Buffer.from(await dl.data.arrayBuffer());
  const inicio = Date.now();
  let resultado: Awaited<ReturnType<typeof transcreverAudioOpenAi>>;
  try {
    resultado = await transcreverAudioOpenAi(
      { apiKey: chave },
      buffer,
      msg.media_mime ?? "audio/ogg",
    );
  } catch (err) {
    const detalhe = err instanceof Error ? err.message : "transcription_failed";
    await admin.from("llm_calls").insert({
      organization_id: authz.org.orgId,
      purpose: "transcricao_de_audio",
      provider: "openai",
      model: "whisper-1",
      input_tokens: 0,
      output_tokens: 0,
      cost_cents: null,
      latency_ms: Date.now() - inicio,
      status: "erro",
      error_code: "provedor_indisponivel",
      error_message: detalhe.slice(0, 300),
    });
    return fail("transcricao_falhou", "A transcrição não saiu. Tente de novo.", 502, { requestId });
  }

  const texto = resultado.text.trim();
  const { error: custoErro } = await admin.from("llm_calls").insert({
    organization_id: authz.org.orgId,
    purpose: 'transcricao_de_audio',
    provider: "openai",
    model: resultado.model,
    input_tokens: resultado.uso.inputTokens,
    output_tokens: resultado.uso.outputTokens,
    cost_cents: resultado.costCents,
    latency_ms: Date.now() - inicio,
    status: texto ? "ok" : "erro",
    error_code: texto ? null : "transcricao_vazia",
    error_message: texto ? null : "A OpenAI devolveu texto vazio.",
  });
  if (custoErro) {
    logger.warn("[transcricao] o custo não entrou em execuções", {
      organization_id: authz.org.orgId,
      message_id: msg.id,
      error: custoErro.message,
    });
  }
  if (!texto) {
    return fail("transcricao_vazia", "A transcrição voltou vazia.", 502, { requestId });
  }

  const { error: gravarErro } = await admin
    .from("messages")
    .update({ media_derived_text: texto, media_derived_status: "ready" })
    .eq("id", msg.id)
    .eq("organization_id", authz.org.orgId);
  if (gravarErro) return fail("gravar", "A transcrição saiu, mas não ficou gravada.", 500, { requestId });

  return ok({ texto, situacao: "pronto" }, { requestId });
}
