import { describe, expect, it } from "vitest";

import { aggregateUsage, type InvocationRow } from "@/lib/ai/usage/aggregate";
import { avisosDoPeriodo } from "@/lib/ai/usage/periodo";

const linha = (over: Partial<InvocationRow>): InvocationRow => ({
  created_at: "2026-12-05T12:00:00Z",
  invocation_kind: "agent_turn",
  cost_cents: 100,
  prompt_tokens: 10,
  completion_tokens: 2,
  total_tokens: 12,
  latency_ms: 1,
  ...over,
});

describe("o gasto separa provedor e modelo", () => {
  it("junta Claude e outro provedor sem misturar o custo", () => {
    const payload = aggregateUsage(
      [
        linha({ provider: "anthropic", model: "claude-sonnet-4-6", cost_cents: 400, cache_read_tokens: 80 }),
        linha({
          provider: "openai",
          model: "gpt-5-mini",
          invocation_kind: "checkpoint",
          cost_cents: 20,
        }),
      ],
      new Map(),
      new Map(),
      { from: new Date("2026-12-05T00:00:00Z"), to: new Date("2026-12-05T00:00:00Z") },
    );

    expect(payload.por_modelo.map((m) => m.model)).toEqual(["claude-sonnet-4-6", "gpt-5-mini"]);
    expect(payload.por_modelo[0]).toMatchObject({
      provider: "anthropic",
      cost_cents: 400,
      cache_read_tokens: 80,
    });
    expect(payload.totals.input_tokens).toBe(20);
    expect(payload.totals.cache_read_tokens).toBe(80);
  });
});

describe("avisos do período", () => {
  const base = {
    mostradoDe: "2026-09-07",
    mostradoAte: "2026-12-05",
    hoje: "2026-12-05",
    linhas: 3,
    tetoDeLinhas: 50_000,
  };

  it("avisa quando a busca passa de 90 dias", () => {
    expect(
      avisosDoPeriodo({ ...base, pedidoDe: "2026-01-01", pedidoAte: "2026-12-05" })[0],
    ).toContain("90");
  });

  it("avisa data futura e lista cortada", () => {
    const avisos = avisosDoPeriodo({
      ...base,
      pedidoDe: "2026-12-01",
      pedidoAte: "2026-12-20",
      linhas: 50_000,
    });
    expect(avisos.some((a) => a.includes("futuro"))).toBe(true);
    expect(avisos.some((a) => a.includes("cortada"))).toBe(true);
  });
});
