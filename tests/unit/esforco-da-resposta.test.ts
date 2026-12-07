import { describe, expect, it, vi } from "vitest";

import {
  chamarComRecuo,
  esforcoDaResposta,
  juntarOpcoesDoProvedor,
} from "@/lib/agent-engine/edge/llm/esforco-da-resposta";

describe("esforço da resposta ao cliente", () => {
  it("pede o mínimo no Claude e no GPT, e não mexe no fechamento", () => {
    expect(esforcoDaResposta("anthropic", "agent_turn")).toEqual({ anthropic: { effort: "low" } });
    expect(esforcoDaResposta("openai", "agent_turn")).toEqual({ openai: { reasoningEffort: "low" } });
    expect(esforcoDaResposta("anthropic", "checkpoint")).toBeUndefined();
    expect(esforcoDaResposta("google", "agent_turn")).toBeUndefined();
  });

  it("junta o cache e o esforço no mesmo namespace", () => {
    const junto = juntarOpcoesDoProvedor(
      { openai: { promptCacheKey: "org:1", promptCacheRetention: "24h" as const } },
      { openai: { reasoningEffort: "low" as const } },
    );
    expect(junto).toEqual({
      openai: { promptCacheKey: "org:1", promptCacheRetention: "24h", reasoningEffort: "low" },
    });
  });

  it("tira o campo recusado e não tenta de novo um erro de cota", async () => {
    const chamar = vi
      .fn()
      .mockRejectedValueOnce(new Error("Unsupported parameter: effort"))
      .mockResolvedValueOnce("ok");
    await expect(
      chamarComRecuo(chamar, {
        temCache: false,
        temEsforco: true,
        aoRecusarCache: () => undefined,
        aoRecusarEsforco: () => undefined,
      }),
    ).resolves.toBe("ok");
    expect(chamar).toHaveBeenNthCalledWith(1, true, true);
    expect(chamar).toHaveBeenNthCalledWith(2, true, false);

    const cota = vi.fn().mockRejectedValue(new Error("insufficient_quota"));
    await expect(
      chamarComRecuo(cota, {
        temCache: true,
        temEsforco: true,
        aoRecusarCache: () => undefined,
        aoRecusarEsforco: () => undefined,
      }),
    ).rejects.toThrow(/quota/);
    expect(cota).toHaveBeenCalledTimes(1);
  });
});