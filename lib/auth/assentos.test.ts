import { describe, expect, it } from "vitest";

import { ASSENTOS_PADRAO, cabeMaisAssento, subusuariosUsados } from "./assentos";

describe("assentos", () => {
  it("empresa nova cabe 5 subusuários e o responsável não conta", () => {
    expect(ASSENTOS_PADRAO).toBe(5);
    expect(subusuariosUsados(1, 0)).toBe(0);
    expect(
      cabeMaisAssento({ limite: 5, membrosAtivos: 1, convitesPendentes: 0, novos: 5 }),
    ).toBe(true);
    expect(
      cabeMaisAssento({ limite: 5, membrosAtivos: 1, convitesPendentes: 0, novos: 6 }),
    ).toBe(false);
  });

  it("convite pendente ocupa vaga antes do aceite", () => {
    expect(subusuariosUsados(1, 5)).toBe(5);
    expect(
      cabeMaisAssento({ limite: 5, membrosAtivos: 1, convitesPendentes: 5, novos: 1 }),
    ).toBe(false);
  });

  it("quem já tem mais gente do que o padrão não é empurrado para fora da conta", () => {
    expect(subusuariosUsados(8, 0)).toBe(7);
    expect(
      cabeMaisAssento({ limite: 7, membrosAtivos: 8, convitesPendentes: 0, novos: 1 }),
    ).toBe(false);
    expect(
      cabeMaisAssento({ limite: 8, membrosAtivos: 8, convitesPendentes: 0, novos: 1 }),
    ).toBe(true);
  });
});
