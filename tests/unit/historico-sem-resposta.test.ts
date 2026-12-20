import { describe, expect, it } from "vitest";

import {
  HISTORICO_SEM_RESPOSTA_MS,
  historicoAindaCabeNaJanela,
} from "@/lib/waha/historico-sem-resposta";

describe("histórico sem resposta", () => {
  it("a janela cobre algumas horas, não só 15 minutos", () => {
    expect(HISTORICO_SEM_RESPOSTA_MS).toBe(6 * 60 * 60 * 1000);
  });

  it("mensagem de 38 minutos atrás ainda acorda se ninguém respondeu", () => {
    const agora = Date.parse("2026-12-20T17:14:20.000Z");
    expect(historicoAindaCabeNaJanela("2026-12-20T16:36:25.000Z", agora)).toBe(true);
  });

  it("mensagem de 15 minutos ainda cabe; de 7 horas, não", () => {
    const agora = Date.parse("2026-12-20T18:00:00.000Z");
    expect(historicoAindaCabeNaJanela("2026-12-20T17:45:00.000Z", agora)).toBe(true);
    expect(historicoAindaCabeNaJanela("2026-12-20T10:59:00.000Z", agora)).toBe(false);
  });
});
