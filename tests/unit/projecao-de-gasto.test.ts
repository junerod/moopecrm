import { describe, expect, it } from "vitest";

import { aggregateUsage, type InvocationRow } from "@/lib/ai/usage/aggregate";
import { alertaDeGasto, projetarMes, textoDoAlerta } from "@/lib/ai/usage/projecao";

const HOJE = new Date("2026-12-05T15:00:00Z");

describe("projeção do mês", () => {
  it("projeta o ritmo dos dias deste mês que já passaram", () => {
    const serie = [
      { day: "2026-11-30", value: 9_999 },
      { day: "2026-12-01", value: 100 },
      { day: "2026-12-05", value: 100 },
      { day: "2026-12-06", value: 9_999 },
    ];
    const p = projetarMes(serie, HOJE);
    expect(p.gastoNoMesCents).toBe(200);
    expect(p.diasMedidos).toBe(2);
    expect(p.diasNoMes).toBe(31);
    expect(p.fechamentoCents).toBe(Math.round((200 / 2) * 31));
  });

  it("sem teto não há alerta", () => {
    expect(alertaDeGasto({ fechamentoCents: 50_000, tetoCents: 0, limiarPct: 80 })).toBe("nenhum");
  });

  it("passa do teto é alto, e chega no limiar é atenção", () => {
    expect(alertaDeGasto({ fechamentoCents: 2_000, tetoCents: 1_000, limiarPct: 80 })).toBe("alto");
    expect(alertaDeGasto({ fechamentoCents: 800, tetoCents: 1_000, limiarPct: 80 })).toBe("atencao");
    expect(alertaDeGasto({ fechamentoCents: 100, tetoCents: 1_000, limiarPct: 80 })).toBe("nenhum");
  });

  it("com o modo desligado o texto ainda diz que ninguém será avisado", () => {
    const texto = textoDoAlerta({
      projecao: projetarMes([{ day: "2026-12-05", value: 10_000 }], HOJE),
      tetoCents: 1_000,
      limiarPct: 80,
      modo: "off",
      semPreco: 2,
    });
    expect(texto.nivel).toBe("alto");
    expect(texto.titulo).toBe("O mês passa do limite");
    expect(texto.corpo).toContain("desligado");
    expect(texto.corpo).toContain("sem preço");
  });
});

describe("gasto por tipo de chamada", () => {
  it("separa o custo e conta a chamada sem preço", () => {
    const rows: InvocationRow[] = [
      {
        created_at: "2026-12-05T12:00:00Z",
        invocation_kind: "agent_turn",
        cost_cents: 300,
        prompt_tokens: 1000,
        completion_tokens: 200,
        total_tokens: 1200,
        latency_ms: 10,
      },
      {
        created_at: "2026-12-05T12:01:00Z",
        invocation_kind: "checkpoint",
        cost_cents: null,
        prompt_tokens: 50,
        completion_tokens: 10,
        total_tokens: 60,
        latency_ms: 10,
      },
    ];
    const payload = aggregateUsage(rows, new Map(), new Map(), {
      from: new Date("2026-12-05T00:00:00Z"),
      to: new Date("2026-12-05T00:00:00Z"),
    });
    expect(payload.totals.cost_cents).toBe(300);
    expect(payload.totals.sem_preco).toBe(1);
    expect(payload.por_chamada[0]).toMatchObject({
      purpose: "agent_turn",
      rotulo: "Responder o cliente",
      cost_cents: 300,
      chamadas: 1,
    });
    expect(payload.por_chamada[1]).toMatchObject({
      purpose: "checkpoint",
      sem_preco: 1,
      cost_cents: 0,
    });
  });
});
