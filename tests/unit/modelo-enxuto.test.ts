import { describe, expect, it, vi } from "vitest";

import { modeloEnxuto, MODELO_DE_REGISTRO } from "@/lib/ai/pontos/modelo-enxuto";
import { runModelCall } from "@/lib/agent-engine/edge/llm/run-model-call";

const base = {
  provider: "anthropic",
  origem: "herdado_de_quem_chamou",
  modelosLiberados: [] as string[],
};

describe("registro herdado de um Sonnet não paga o Sonnet", () => {
  for (const purpose of [
    "checkpoint",
    "stage_classifier",
    "jailbreak_detect",
    "promise_semantic",
    "compaction",
    "flush",
    "followup_classify",
    "followup_decide_timing",
    "operator_turn",
  ]) {
    it(`${purpose} desce para o Haiku`, () => {
      expect(
        modeloEnxuto({ ...base, purpose, modelId: "claude-sonnet-4-6" }),
      ).toBe(MODELO_DE_REGISTRO);
    });
  }

  it("a frase que o cliente lê fica no Sonnet", () => {
    expect(modeloEnxuto({ ...base, purpose: "agent_turn", modelId: "claude-sonnet-4-6" })).toBe(
      "claude-sonnet-4-6",
    );
  });

  it("rascunho e automação, que a pessoa lê, ficam no Sonnet", () => {
    expect(
      modeloEnxuto({ ...base, purpose: "draft_suggestion", modelId: "claude-sonnet-4-6" }),
    ).toBe("claude-sonnet-4-6");
  });

  it("agente da OpenAI não vira Haiku", () => {
    expect(
      modeloEnxuto({
        ...base,
        provider: "openai",
        purpose: "checkpoint",
        modelId: "gpt-5.6-luna",
      }),
    ).toBe("gpt-5.6-luna");
  });

  it("quem escolheu no painel não é rebaixado", () => {
    expect(
      modeloEnxuto({
        ...base,
        origem: "binding",
        purpose: "checkpoint",
        modelId: "claude-sonnet-4-6",
      }),
    ).toBe("claude-sonnet-4-6");
  });

  it("lista só com Sonnet não devolve o registro para o Sonnet", () => {
    expect(
      modeloEnxuto({
        ...base,
        purpose: "checkpoint",
        modelId: "claude-sonnet-4-6",
        modelosLiberados: ["claude-sonnet-4-6"],
      }),
    ).toBe(MODELO_DE_REGISTRO);
  });

  it("o padrão da organização também desce no registro", () => {
    for (const purpose of ["flush", "followup_classify", "followup_decide_timing", "operator_turn"]) {
      expect(
        modeloEnxuto({
          ...base,
          origem: "padrao_da_organizacao",
          purpose,
          modelId: "claude-sonnet-4-6",
        }),
      ).toBe(MODELO_DE_REGISTRO);
    }
  });

  it("variável de ambiente continua sendo escolha", () => {
    expect(
      modeloEnxuto({
        ...base,
        origem: "variavel_de_ambiente",
        purpose: "flush",
        modelId: "claude-sonnet-4-6",
      }),
    ).toBe("claude-sonnet-4-6");
  });
});

function poolFalso() {
  const query = vi.fn(async (sql: string) => {
    if (sql.includes("settings->'llm'")) {
      return { rows: [{ llm: { provider: "anthropic", default_model: "claude-sonnet-4-5" } }] };
    }
    if (sql.includes("from ai_purpose_bindings")) return { rows: [] };
    if (sql.includes("from ai_provider_credentials")) return { rows: [] };
    if (sql.includes("insert into llm_calls")) return { rows: [{ id: "call-1" }] };
    return { rows: [] };
  });
  return { query } as never;
}

describe("o seam aplica o Haiku na chamada de verdade", () => {
  it("checkpoint herdado de Sonnet sai como Haiku na fábrica", async () => {
    const chamadas: Array<{ provider: string; modelId: string }> = [];
    const fabrica = (provider: string) => (apiKey: string, modelId: string) => {
      chamadas.push({ provider, modelId });
      void apiKey;
      return {
        specificationVersion: "v3",
        provider,
        modelId,
        doGenerate: async () => ({
          content: [{ type: "text", text: "ok" }],
          finishReason: { unified: "stop", raw: undefined },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 1, text: 1, reasoning: 0 },
          },
          warnings: [],
        }),
      } as never;
    };

    await runModelCall(
      poolFalso(),
      { anthropicApiKey: "chave-anthropic", openaiApiKey: "chave-openai", cacheTtl: "1h" },
      {
        tenantId: "11111111-1111-4111-8111-111111111111",
        purpose: "checkpoint",
        model: "claude-sonnet-4-6",
        llmOverride: { provider: "anthropic", credentialId: null },
        messages: [{ role: "user", content: "oi" }],
      },
      { registry: { anthropic: fabrica("anthropic"), openai: fabrica("openai") } },
    );

    expect(chamadas).toEqual([{ provider: "anthropic", modelId: MODELO_DE_REGISTRO }]);
  });

  it("lista só com Sonnet ainda deixa o fechamento sair no Haiku", async () => {
    const chamadas: string[] = [];
    const fabrica = () => (_apiKey: string, modelId: string) => {
      chamadas.push(modelId);
      return {
        specificationVersion: "v3",
        provider: "anthropic",
        modelId,
        doGenerate: async () => ({
          content: [{ type: "text", text: "ok" }],
          finishReason: { unified: "stop", raw: undefined },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 1, text: 1, reasoning: 0 },
          },
          warnings: [],
        }),
      } as never;
    };
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("settings->'llm'")) {
        return {
          rows: [
            {
              llm: {
                provider: "anthropic",
                default_model: "claude-sonnet-4-6",
                enabled_models: ["claude-sonnet-4-6"],
              },
            },
          ],
        };
      }
      if (sql.includes("from ai_purpose_bindings")) return { rows: [] };
      if (sql.includes("from ai_provider_credentials")) return { rows: [] };
      if (sql.includes("insert into llm_calls")) return { rows: [{ id: "call-1" }] };
      return { rows: [] };
    });

    await runModelCall(
      { query } as never,
      { anthropicApiKey: "chave-anthropic", openaiApiKey: "chave-openai", cacheTtl: "1h" },
      {
        tenantId: "11111111-1111-4111-8111-111111111111",
        purpose: "checkpoint",
        model: "claude-sonnet-4-6",
        llmOverride: { provider: "anthropic", credentialId: null },
        messages: [{ role: "user", content: "oi" }],
      },
      { registry: { anthropic: fabrica(), openai: fabrica() } },
    );

    expect(chamadas).toEqual([MODELO_DE_REGISTRO]);
  });
});
