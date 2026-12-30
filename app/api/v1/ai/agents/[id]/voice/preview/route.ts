/**
 * POST /api/v1/ai/agents/[id]/voice/preview
 *
 * Gera em memória uma prévia OGG/Opus da voz configurada no Estúdio de Voz do
 * agente (OpenAI gpt-4o-mini-tts). Zero gravação em disco ou storage.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import {
  VOZES_OPENAI_IDS,
  entradaPronunciaSchema,
} from "@/lib/ai/voice/config";
import { resolverChaveOpenAiNoApp } from "@/lib/ai/voice/credencial";
import { normalizarTextoParaFala } from "@/lib/ai/voice/normalizer";
import {
  montarInstrucoesDeVoz,
  openAiTtsProvider,
} from "@/lib/ai/voice/tts-provider";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const UUID_RX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const previewRequestSchema = z.object({
  texto: z.string().trim().min(3, "Digite pelo menos 3 caracteres para testar.").max(500),
  voice: z.enum(VOZES_OPENAI_IDS).default("coral"),
  velocidade: z.number().min(0.85).max(1.2).default(1.02),
  entonacao: z
    .enum(["consultivo", "direto", "empatico", "energetico"])
    .default("consultivo"),
  instrucoes_extras: z.string().trim().max(400).default(""),
  dicionario_pronuncia: z.array(entradaPronunciaSchema).max(50).default([]),
});

interface RouteCtx {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id: agentId } = await ctx.params;

  if (!UUID_RX.test(agentId)) {
    return fail("invalid_request", "Identificador do agente inválido.", 400, {
      requestId,
    });
  }

  const authz = await requireRole("manager", {
    requestId,
    resource: "ai_agents",
  });
  if (!authz.ok) return authz.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = previewRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(
      "validation_failed",
      "Revise os parâmetros da prévia de voz.",
      422,
      { requestId, details: parsed.error.flatten() },
    );
  }

  const admin = createAdminClient();
  const { data: agent } = await admin
    .from("ai_agents")
    .select("id")
    .eq("id", agentId)
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();

  if (!agent) {
    return fail("not_found", "Assistente não encontrado nesta organização.", 404, {
      requestId,
    });
  }

  const openAiKey = await resolverChaveOpenAiNoApp(admin, authz.org.orgId);
  if (!openAiKey) {
    return fail(
      "unprocessable_entity",
      "Cadastre uma chave da OpenAI em Credenciais (ou configure OPENAI_API_KEY) para ouvir e enviar áudios.",
      422,
      { requestId },
    );
  }

  const v = parsed.data;
  const textoFalado = normalizarTextoParaFala(v.texto, v.dicionario_pronuncia);
  if (!textoFalado) {
    return fail(
      "validation_failed",
      "O texto informado não contém palavras faláveis após limpeza.",
      422,
      { requestId },
    );
  }

  try {
    const tts = openAiTtsProvider({ apiKey: openAiKey, timeoutMs: 20_000 });
    const result = await tts.synthesize({
      text: textoFalado,
      voice: v.voice,
      speed: v.velocidade,
      instructions: montarInstrucoesDeVoz({
        entonacao: v.entonacao,
        instrucoes_extras: v.instrucoes_extras,
        dicionario_pronuncia: v.dicionario_pronuncia,
      }),
    });

    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.mime,
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
        "X-Voice-Normalized-Text": encodeURIComponent(textoFalado.slice(0, 600)),
        "X-Voice-Duration-Est": String(result.estimatedDurationSec),
      },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "tts_failed";
    logger.warn("[ai.voice.preview] síntese falhou", {
      organization_id: authz.org.orgId,
      agent_id: agentId,
      detail: detail.slice(0, 180),
    });
    return fail(
      "ai_provider_error",
      "Não foi possível gerar a prévia de áudio agora. Confira a chave OpenAI e tente novamente.",
      502,
      { requestId },
    );
  }
}
