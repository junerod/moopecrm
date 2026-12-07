import { describe, expect, it } from "vitest";

import { costCents, custoDaLinha } from "@/lib/agent-engine/edge/llm/pricing";

const UM_MILHAO = {
  inputTokens: 1_000_000,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

describe("preço do modelo na conta", () => {
  it("Sonnet 5 vigente é US$ 3 de entrada e US$ 15 de saída", () => {
    expect(costCents("claude-sonnet-5", UM_MILHAO)).toBe(300);
    expect(
      costCents("claude-sonnet-5", {
        inputTokens: 0,
        outputTokens: 1_000_000,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      }),
    ).toBe(1500);
    expect(costCents("anthropic/claude-sonnet-5", UM_MILHAO)).toBe(300);
  });

  it("Sonnet 5 de agosto ainda usa o preço de introdução", () => {
    const agosto = new Date("2026-08-15T12:00:00.000Z");
    const setembro = new Date("2026-09-01T00:00:00.000Z");
    expect(costCents("claude-sonnet-5", UM_MILHAO, agosto)).toBe(200);
    expect(costCents("claude-sonnet-5", UM_MILHAO, setembro)).toBe(300);
  });

  it("leitura de cache do Sonnet 5 custa um décimo, e a gravação de 1h o dobro", () => {
    expect(
      costCents("claude-sonnet-5", {
        inputTokens: 1_000_000,
        outputTokens: 0,
        cacheReadTokens: 1_000_000,
        cacheWriteTokens: 0,
      }),
    ).toBe(30);
    expect(
      costCents("claude-sonnet-5", {
        inputTokens: 1_000_000,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 1_000_000,
      }),
    ).toBe(600);
  });

  it("não cobra a parcela cacheada de novo como entrada cheia", () => {
    expect(
      costCents("claude-sonnet-5", {
        inputTokens: 1_000_000,
        outputTokens: 0,
        cacheReadTokens: 800_000,
        cacheWriteTokens: 0,
      }),
    ).toBe(84);
  });

  it("Sonnet 4.6 continua na tarifa do Sonnet 4, e o Opus 4.8 não herda a do Opus 4", () => {
    expect(costCents("claude-sonnet-4-6", UM_MILHAO)).toBe(300);
    expect(costCents("claude-opus-4-8", UM_MILHAO)).toBe(500);
    expect(costCents("claude-opus-4", UM_MILHAO)).toBe(1500);
    expect(costCents("claude-opus-5", UM_MILHAO)).toBe(500);
  });

  it("modelo desconhecido continua sem preço", () => {
    expect(costCents("modelo-que-nao-existe", UM_MILHAO)).toBeNull();
  });

  it("a tela calcula a linha antiga sem preço e não reescreve a que já tem custo", () => {
    expect(
      custoDaLinha({
        model: "claude-sonnet-5",
        cost_cents: null,
        input_tokens: 1_000_000,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
        created_at: "2026-12-01T00:00:00.000Z",
      }),
    ).toBe(300);
    expect(
      custoDaLinha({
        model: "claude-sonnet-5",
        cost_cents: 12,
        input_tokens: 1_000_000,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
      }),
    ).toBe(12);
  });
});
