import { describe, expect, it } from "vitest";

import { cacheDaChamada, cacheRecusado } from "@/lib/agent-engine/edge/llm/cache-da-chamada";
import { buildStablePrefix } from "@/lib/agent-engine/edge/llm/stable-prefix";

const ORG = "11111111-1111-4111-8111-111111111111";

describe("prazo máximo de cache por provedor", () => {
  it("Claude fica em 1 hora, que é o teto da API", () => {
    expect(cacheDaChamada({ provider: "anthropic", model: "claude-sonnet-5", organizationId: ORG })).toEqual({
      prazo: "1h",
      breakpointExplicito: false,
    });
  });

  it("GPT anterior ao 5.6 pede 24 horas, com a chave da organização", () => {
    expect(
      cacheDaChamada({ provider: "openai", model: "gpt-5.4", organizationId: ORG }).providerOptions,
    ).toEqual({
      openai: { promptCacheKey: `org:${ORG}`, promptCacheRetention: "24h" },
    });
  });

  it("GPT-5.6 pede 30 minutos, o único prazo que a API dele aceita", () => {
    const cache = cacheDaChamada({
      provider: "openai",
      model: "openai/gpt-5.6-terra",
      organizationId: ORG,
    });
    expect(cache.prazo).toBe("30m");
    expect(cache.breakpointExplicito).toBe(true);
    expect(cache.providerOptions?.openai.promptCacheOptions).toEqual({ mode: "explicit", ttl: "30m" });
  });

  it("Google e OpenRouter não recebem campo de cache da OpenAI", () => {
    expect(cacheDaChamada({ provider: "google", model: "gemini-3.5-flash", organizationId: ORG }).prazo).toBe(
      "nenhum",
    );
    expect(cacheDaChamada({ provider: "openrouter", model: "openai/gpt-5.4", organizationId: ORG }).providerOptions).toBeUndefined();
  });

  it("a marca do GPT-5.6 fica no system, depois do texto fixo", () => {
    const prefixo = buildStablePrefix({
      system: "texto fixo",
      cacheTtl: "1h",
      breakpointDaOpenAI: true,
    });
    expect(prefixo.system?.providerOptions).toMatchObject({
      anthropic: { cacheControl: { type: "ephemeral", ttl: "1h" } },
      openai: { promptCacheBreakpoint: { mode: "explicit" } },
    });
  });

  it("recusa do campo de cache é reconhecida, e um erro de saldo não", () => {
    expect(cacheRecusado(new Error("Unsupported parameter: prompt_cache_retention"))).toBe(true);
    expect(cacheRecusado(new Error("insufficient_quota"))).toBe(false);
  });
});
