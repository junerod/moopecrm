/**
 * Resolução de credencial OpenAI para síntese de voz (BYOK da organização com
 * fallback na chave da instalação) e contagem de consumo mensal de áudios IA.
 */
import type pg from "pg";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  resolveOrgLlmConfig,
  type LlmEdgeConfig,
} from "@/lib/agent-engine/edge/llm/credentials";
import { byteaToBuffer, decryptKey } from "@/lib/crypto/aes_gcm";

/**
 * Resolve a chave OpenAI no contexto do worker (com pg.Pool).
 * Mesma precedência da transcrição Whisper: BYOK OpenAI da org → OPENAI_API_KEY do env.
 */
export async function resolverChaveOpenAiNoPool(
  pool: pg.Pool,
  llmCfg: LlmEdgeConfig,
  organizationId: string,
): Promise<string | null> {
  try {
    const resolved = await resolveOrgLlmConfig(pool, llmCfg, organizationId, {
      provider: "openai",
    });
    return resolved.apiKey || null;
  } catch {
    return llmCfg.openaiApiKey?.trim() || null;
  }
}

/**
 * Resolve a chave OpenAI no contexto das rotas Next.js (com Supabase admin client).
 * Usa a credencial ativa mais recente do provedor `openai` ou cai em `process.env.OPENAI_API_KEY`.
 */
export async function resolverChaveOpenAiNoApp(
  admin: SupabaseClient,
  organizationId: string,
): Promise<string | null> {
  const { data } = await admin
    .from("ai_provider_credentials")
    .select("api_key_encrypted, api_key_iv, api_key_tag")
    .eq("organization_id", organizationId)
    .eq("provider", "openai")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const row = data as {
    api_key_encrypted?: string | Buffer | null;
    api_key_iv?: string | Buffer | null;
    api_key_tag?: string | Buffer | null;
  } | null;

  if (row?.api_key_encrypted && row.api_key_iv && row.api_key_tag) {
    try {
      const dec = decryptKey({
        ciphertext: byteaToBuffer(row.api_key_encrypted),
        iv: byteaToBuffer(row.api_key_iv),
        tag: byteaToBuffer(row.api_key_tag),
      });
      if (dec.trim()) return dec.trim();
    } catch {
      // Fallback para env abaixo
    }
  }

  const fromEnv = process.env.OPENAI_API_KEY?.trim();
  return fromEnv || null;
}

/** Conta quantos áudios de IA esta organização já enviou no mês corrente (UTC). */
export async function contarAudiosIaNoMesPool(
  pool: pg.Pool,
  organizationId: string,
): Promise<number> {
  const { rows } = await pool.query<{ total: string }>(
    `select count(*)::text as total
       from messages
      where organization_id = $1
        and direction = 'outbound'
        and type = 'audio'
        and sent_via = 'ai_agent'
        and sent_at >= date_trunc('month', now())`,
    [organizationId],
  );
  return Number(rows[0]?.total ?? 0) || 0;
}

/** Versão para rotas Next.js / Server Components usando Supabase admin client. */
export async function contarAudiosIaNoMesApp(
  admin: SupabaseClient,
  organizationId: string,
): Promise<number> {
  const inicioMes = new Date();
  inicioMes.setUTCDate(1);
  inicioMes.setUTCHours(0, 0, 0, 0);

  const { count, error } = await admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("direction", "outbound")
    .eq("type", "audio")
    .eq("sent_via", "ai_agent")
    .gte("sent_at", inicioMes.toISOString());

  if (error) return 0;
  return count ?? 0;
}
