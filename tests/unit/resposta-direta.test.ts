import { describe, expect, it } from "vitest";

import { respostaDiretaDaConexao } from "@/lib/moope/resposta-direta";

describe("resposta direta da gestão", () => {
  it("só a locadora ativa e ligada", () => {
    expect(
      respostaDiretaDaConexao({ kind: "locadora", status: "active", resposta_direta: true }),
    ).toBe(true);
    expect(
      respostaDiretaDaConexao({ kind: "locadora", status: "active", resposta_direta: false }),
    ).toBe(false);
    expect(
      respostaDiretaDaConexao({ kind: "locadora", status: "disabled", resposta_direta: true }),
    ).toBe(false);
    expect(
      respostaDiretaDaConexao({ kind: "juridico", status: "active", resposta_direta: true }),
    ).toBe(false);
    expect(respostaDiretaDaConexao(null)).toBe(false);
  });
});
