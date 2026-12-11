import { describe, expect, it } from "vitest";

import { valoresDeTextoParaModelo } from "@/lib/campanhas/modelo-oficial";

describe("valores do modelo da campanha", () => {
  it("um único texto posicional recebe o nome", () => {
    const values = valoresDeTextoParaModelo({
      components: [{ type: "BODY", text: "Olá {{1}}, sua proposta está pronta." }],
      nome: "Maria",
      telefone: "5511999990000",
      email: "maria@exemplo.com",
    });
    expect(values).toEqual({ "1": "Maria" });
  });

  it("dois textos sem nome de campo ficam vazios — não inventa a ordem", () => {
    const values = valoresDeTextoParaModelo({
      components: [{ type: "BODY", text: "Olá {{1}}, pedido {{2}}." }],
      nome: "Maria",
      telefone: "5511999990000",
      email: "maria@exemplo.com",
    });
    expect(values).toEqual({});
  });

  it("campo com nome de pessoa recebe o nome", () => {
    const values = valoresDeTextoParaModelo({
      components: [{ type: "BODY", text: "Olá {{customer_name}}" }],
      parameterFormat: "NAMED",
      nome: "Maria",
      telefone: "",
      email: "",
    });
    expect(values).toEqual({ customer_name: "Maria" });
  });
});
