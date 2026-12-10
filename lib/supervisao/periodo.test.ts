import { describe, expect, it } from "vitest";

import { ehPeriodoPronto, janelaDoIntervalo, janelaDoPeriodo } from "@/lib/supervisao/periodo";

describe("período da supervisão", () => {
  const agora = new Date("2026-09-12T15:00:00.000Z");

  it("hoje começa à meia-noite local", () => {
    const { from, to } = janelaDoPeriodo("hoje", agora);
    expect(to.toISOString()).toBe(agora.toISOString());
    expect(from.getHours()).toBe(0);
  });

  it("7 e 30 dias recuam sem inventar calendário custom", () => {
    expect(janelaDoPeriodo("7d", agora).from.getTime()).toBe(agora.getTime() - 7 * 86400000);
    expect(janelaDoPeriodo("30d", agora).from.getTime()).toBe(agora.getTime() - 30 * 86400000);
  });

  it("o parceiro continua só com hoje, 7 e 30 dias", () => {
    expect(ehPeriodoPronto("7d")).toBe(true);
    expect(ehPeriodoPronto("este_mes")).toBe(false);
    expect(ehPeriodoPronto("custom")).toBe(false);
  });

  it("este mês começa no dia 1 em Brasília, e o mês passado fecha antes disso", () => {
    const este = janelaDoPeriodo("este_mes", agora);
    expect(este.from.toISOString()).toBe("2026-09-01T03:00:00.000Z");
    expect(este.to.toISOString()).toBe(agora.toISOString());
    const passado = janelaDoPeriodo("mes_passado", agora);
    expect(passado.from.toISOString()).toBe("2026-08-01T03:00:00.000Z");
    expect(passado.to.toISOString()).toBe("2026-09-01T02:59:59.999Z");
  });

  it("janeiro olha dezembro do ano anterior", () => {
    const janeiro = new Date("2026-01-05T15:00:00.000Z");
    expect(janelaDoPeriodo("mes_passado", janeiro).from.toISOString()).toBe(
      "2025-12-01T03:00:00.000Z",
    );
  });

  it("o intervalo rejeita fim antes do começo e corta o futuro", () => {
    expect(janelaDoIntervalo("2026-09-10", "2026-09-01", agora)).toEqual({
      erro: "O começo precisa ser antes do fim.",
    });
    expect(janelaDoIntervalo("2026-12-01", "2026-12-31", agora)).toEqual({
      erro: "O período ainda não começou.",
    });
    const janela = janelaDoIntervalo("2026-09-01", "2026-09-30", agora);
    if (!("from" in janela)) throw new Error(janela.erro);
    expect(janela.to.toISOString()).toBe(agora.toISOString());
  });
});
