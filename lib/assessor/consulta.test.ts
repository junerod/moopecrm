import { describe, expect, it } from "vitest";

import { montarPainelCrm } from "./consulta";

describe("painel da consulta do Assessor", () => {
  it("resumo monta KPIs, barras do funil e alerta de WhatsApp caído — sem inventar crescimento", () => {
    const out = montarPainelCrm({
      kind: "resumo",
      orgNome: "Moope Frotas",
      kpis: [
        { label: "Novos", value: "12", tone: "ok" },
        { label: "Iniciados", value: "8", tone: "ok" },
        { label: "Abertos", value: "40", tone: "ok" },
        { label: "Ganhos", value: "3", tone: "ok" },
        { label: "Perdidos", value: "1", tone: "warn" },
        { label: "Fila", value: "5", tone: "warn" },
      ],
      bars: [
        { label: "Novo", value: 10, display: "10", total: 40 },
        { label: "Proposta", value: 8, display: "8", total: 40 },
      ],
      rows: [{ title: "Ana", detail: "14:02 · aberto" }],
      alerts: [{ title: "WhatsApp Comercial desconectado", tone: "warn" }],
    });

    expect(out.board.kind).toBe("geral");
    expect(out.board.title).toBe("Painel do CRM");
    expect(out.board.kpis).toHaveLength(6);
    expect(out.board.bars.map((b) => b.label)).toEqual(["Novo", "Proposta"]);
    expect(out.board.bars[0]?.display).toBe("10");
    expect(out.board.barsTitle).toBe("Funil");
    expect(out.board.alerts[0]?.title).toMatch(/desconectado/);
    expect(out.text).toContain("Novos: *12*");
    expect(out.text).toContain("Iniciados: *8*");
    expect(out.text).toContain("Novo *10*");
    expect(out.text).not.toMatch(/cresc/i);
    expect(out.text).not.toMatch(/\+\d+%/);
  });

  it("recorte vazio mostra zero, não um número inventado", () => {
    const out = montarPainelCrm({
      kind: "novos",
      orgNome: "CRM",
      kpis: [{ label: "No recorte", value: "0", tone: "muted" }],
      bars: [],
      rows: [],
      alerts: [],
    });
    expect(out.board.kpis[0]?.value).toBe("0");
    expect(out.text).toContain("No recorte: *0*");
    expect(out.board.rows).toEqual([]);
  });
});
