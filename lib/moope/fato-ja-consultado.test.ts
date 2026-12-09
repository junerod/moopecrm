import { describe, expect, it } from "vitest";

import { aplicarFatoJaConsultado } from "@/lib/moope/fato-ja-consultado";

describe("fato já consultado", () => {
  it("tira a ferramenta que já voltou e manda a IA usar o fato", () => {
    const tools: Record<string, unknown> = {
      moope_listar_oferta: { execute() {} },
      moope_consultar_documentos: { execute() {} },
    };
    const aplicado = aplicarFatoJaConsultado(
      "Consulta ao Frotas desta mensagem, preço de Saveiro: Saveiro: R$ 150,00 por dia.",
      ["moope_listar_oferta"],
      tools,
    );
    expect(aplicado.tiradas).toEqual(["moope_listar_oferta"]);
    expect(tools).not.toHaveProperty("moope_listar_oferta");
    expect(tools).toHaveProperty("moope_consultar_documentos");
    expect(aplicado.texto).toMatch(/Não chame de novo nesta mensagem: moope_listar_oferta/);
    expect(aplicado.texto).toMatch(/Não invente valor/);
  });

  it("não cita ferramenta que este turno não tem", () => {
    const aplicado = aplicarFatoJaConsultado("fato", ["moope_listar_oferta"], {});
    expect(aplicado).toEqual({ texto: "fato", tiradas: [] });
  });
});
