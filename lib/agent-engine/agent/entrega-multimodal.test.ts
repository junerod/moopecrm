import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { DEFAULT_AGENT_VOICE_CONFIG } from "@/lib/ai/voice/config";
import type { ChannelSendMedia, ChannelSendResult } from "../channel-adapter";
import type { LlmEdgeConfig } from "../edge/llm/credentials";
import type { Logger } from "../obs/logger";
import { entregarRespostaComMaestroDeVoz } from "./entrega-multimodal";

function createMockLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

function createMockSupabase(uploadOk = true): SupabaseClient {
  return {
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({
          error: uploadOk ? null : { message: "bucket_unavailable" },
        }),
      }),
    },
  } as unknown as SupabaseClient;
}

function createMockPool(usedCount = 0): pg.Pool {
  const query = vi.fn().mockImplementation((sql: string) => {
    if (sql.includes("count(*)::text")) {
      return Promise.resolve({ rows: [{ total: String(usedCount) }] });
    }
    return Promise.resolve({ rows: [] });
  });
  return { query } as unknown as pg.Pool;
}

const LLM_WITH_KEY: LlmEdgeConfig = {
  openaiApiKey: "sk-test-openai",
};

const LLM_WITHOUT_KEY: LlmEdgeConfig = {};

describe("entregarRespostaComMaestroDeVoz", () => {
  it("envia texto direto em bolhas quando voz está desligada", async () => {
    const bolhas = vi.fn(
      async (): Promise<ChannelSendResult> => ({
        kind: "sent",
        idempotencyKey: "k-1",
        messageId: "msg-1",
      }),
    );
    const unica = vi.fn();

    const res = await entregarRespostaComMaestroDeVoz(
      "Oi! Tudo bem? Como posso te ajudar hoje?",
      {
        pool: createMockPool(),
        supabase: createMockSupabase(),
        llmCfg: LLM_WITH_KEY,
        log: createMockLogger(),
        tenantId: "org-1",
        conversationId: "conv-1",
        voiceConfig: { ...DEFAULT_AGENT_VOICE_CONFIG, enabled: false },
        ultimaEntrada: { type: "audio" },
        enviarTextoEmBolhas: bolhas,
        enviarMensagemUnica: unica,
        podeEnviarMaisUma: () => true,
      },
    );

    expect(res.kind).toBe("sent");
    expect(bolhas).toHaveBeenCalledTimes(1);
    expect(unica).not.toHaveBeenCalled();
  });

  it("sintetiza e envia nota de voz com transcrição quando voz está ativa", async () => {
    const bolhas = vi.fn();
    const enviadas: Array<{ body: string; media?: ChannelSendMedia }> = [];
    const unica = vi.fn(
      async (payload: {
        body: string;
        media?: ChannelSendMedia;
      }): Promise<ChannelSendResult> => {
        enviadas.push(payload);
        return {
          kind: "sent",
          idempotencyKey: `k-${enviadas.length}`,
          messageId: `msg-${enviadas.length}`,
        };
      },
    );
    const synthMock = vi.fn().mockResolvedValue({
      buffer: Buffer.from("OggS-fake-opus-audio"),
      mime: "audio/ogg",
      estimatedDurationSec: 4,
    });

    const res = await entregarRespostaComMaestroDeVoz(
      "Oi! Tudo bem? Que bom falar com você por aqui hoje!",
      {
        pool: createMockPool(3),
        supabase: createMockSupabase(true),
        llmCfg: LLM_WITH_KEY,
        log: createMockLogger(),
        tenantId: "org-1",
        conversationId: "conv-1",
        voiceConfig: {
          ...DEFAULT_AGENT_VOICE_CONFIG,
          enabled: true,
          modo: "inteligente",
        },
        ultimaEntrada: { type: "audio" },
        enviarTextoEmBolhas: bolhas,
        enviarMensagemUnica: unica,
        podeEnviarMaisUma: () => true,
        ttsProviderFactory: () => ({ id: "openai", synthesize: synthMock }),
      },
    );

    expect(res.kind).toBe("sent");
    expect(bolhas).not.toHaveBeenCalled();
    expect(synthMock).toHaveBeenCalledTimes(1);
    expect(enviadas).toHaveLength(1);
    expect(enviadas[0]?.media?.kind).toBe("audio");
    expect(enviadas[0]?.media?.mime).toBe("audio/ogg");
    expect(enviadas[0]?.body).toContain("Tudo bem");
  });

  it("no modo combo (valores R$) envia o texto estruturado + áudio curto complementar", async () => {
    const textoEnviado: string[] = [];
    const midiasEnviadas: Array<{ body: string; media?: ChannelSendMedia }> = [];
    const bolhas = vi.fn(async (texto: string): Promise<ChannelSendResult> => {
      textoEnviado.push(texto);
      return { kind: "sent", idempotencyKey: "k-txt", messageId: "msg-txt" };
    });
    const unica = vi.fn(
      async (payload: {
        body: string;
        media?: ChannelSendMedia;
      }): Promise<ChannelSendResult> => {
        midiasEnviadas.push(payload);
        return { kind: "sent", idempotencyKey: "k-aud", messageId: "msg-aud" };
      },
    );
    const synthMock = vi.fn().mockResolvedValue({
      buffer: Buffer.from("OggS-combo"),
      mime: "audio/ogg",
      estimatedDurationSec: 3,
    });

    const res = await entregarRespostaComMaestroDeVoz(
      "O plano sai por R$ 1.490,00 com garantia de 12 meses.",
      {
        pool: createMockPool(0),
        supabase: createMockSupabase(true),
        llmCfg: LLM_WITH_KEY,
        log: createMockLogger(),
        tenantId: "org-1",
        conversationId: "conv-1",
        voiceConfig: {
          ...DEFAULT_AGENT_VOICE_CONFIG,
          enabled: true,
          modo: "inteligente",
          regra_valores: "combo",
        },
        ultimaEntrada: { type: "audio" },
        enviarTextoEmBolhas: bolhas,
        enviarMensagemUnica: unica,
        podeEnviarMaisUma: () => true,
        ttsProviderFactory: () => ({ id: "openai", synthesize: synthMock }),
      },
    );

    expect(res.kind).toBe("sent");
    expect(textoEnviado).toHaveLength(1);
    expect(textoEnviado[0]).toContain("R$ 1.490,00");
    expect(midiasEnviadas).toHaveLength(1);
    expect(midiasEnviadas[0]?.media?.kind).toBe("audio");
  });

  it("faz fallback silencioso para texto quando não há chave OpenAI ou TTS falha", async () => {
    const bolhas = vi.fn(
      async (): Promise<ChannelSendResult> => ({
        kind: "sent",
        idempotencyKey: "k-fb",
        messageId: "msg-fb",
      }),
    );
    const unica = vi.fn();

    await entregarRespostaComMaestroDeVoz(
      "Oi! Posso te ajudar agora mesmo com isso.",
      {
        pool: createMockPool(0),
        supabase: createMockSupabase(true),
        llmCfg: LLM_WITHOUT_KEY,
        log: createMockLogger(),
        tenantId: "org-1",
        conversationId: "conv-1",
        voiceConfig: {
          ...DEFAULT_AGENT_VOICE_CONFIG,
          enabled: true,
          modo: "sempre_audio",
        },
        ultimaEntrada: { type: "audio" },
        enviarTextoEmBolhas: bolhas,
        enviarMensagemUnica: unica,
        podeEnviarMaisUma: () => true,
      },
    );

    expect(bolhas).toHaveBeenCalledTimes(1);
    expect(unica).not.toHaveBeenCalled();

    await entregarRespostaComMaestroDeVoz(
      "Oi! Posso te ajudar agora mesmo com isso.",
      {
        pool: createMockPool(0),
        supabase: createMockSupabase(true),
        llmCfg: LLM_WITH_KEY,
        log: createMockLogger(),
        tenantId: "org-1",
        conversationId: "conv-1",
        voiceConfig: {
          ...DEFAULT_AGENT_VOICE_CONFIG,
          enabled: true,
          modo: "sempre_audio",
        },
        ultimaEntrada: { type: "audio" },
        enviarTextoEmBolhas: bolhas,
        enviarMensagemUnica: unica,
        podeEnviarMaisUma: () => true,
        ttsProviderFactory: () => ({
          id: "openai",
          synthesize: () => Promise.reject(new Error("openai_timeout")),
        }),
      },
    );

    expect(bolhas).toHaveBeenCalledTimes(2);
    expect(unica).not.toHaveBeenCalled();
  });
});
