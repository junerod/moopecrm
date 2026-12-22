import { describe, expect, it } from "vitest";

import { ASSENTOS_PADRAO, cabeMaisAssento, responsavelUserId, subusuariosUsados } from "./assentos";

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

  it("o responsável é a pessoa mais antiga, não qualquer admin", () => {
    expect(
      responsavelUserId([
        { user_id: "b", accepted_at: "2026-12-21T00:00:00Z", created_at: "2026-12-21T00:00:00Z" },
        { user_id: "a", accepted_at: "2026-09-10T00:00:00Z", created_at: "2026-09-10T00:00:00Z" },
      ]),
    ).toBe("a");
  });

  it("o responsável gravado vale enquanto ainda está na empresa", () => {
    const membros = [
      { user_id: "a", accepted_at: "2026-09-10T00:00:00Z", created_at: "2026-09-10T00:00:00Z" },
      { user_id: "b", accepted_at: "2026-12-21T00:00:00Z", created_at: "2026-12-21T00:00:00Z" },
    ];
    expect(responsavelUserId(membros, "b")).toBe("b");
    expect(responsavelUserId(membros, "sumiu")).toBe("a");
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
