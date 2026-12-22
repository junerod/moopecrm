import { describe, expect, it } from "vitest";

import {
  FALA_RETIRADA_NA_LOJA,
  regraDeRetiradaParaOPrompt,
} from "@/lib/moope/exemplo-assistente-locadora";
import { pedeEntregaForaDaLoja } from "@/lib/moope/retirada-na-loja";

describe("retirada e devolução só na loja", () => {
  it("a pergunta da pousada é entrega fora da loja", () => {
    expect(pedeEntregaForaDaLoja("Você entregam na Pousada Tucano do Cuiabá em Itaipava?")).toBe(
      true,
    );
    expect(pedeEntregaForaDaLoja("Sim, seria entrega e retirada nessa Pousada.")).toBe(true);
    expect(pedeEntregaForaDaLoja("pode devolver no aeroporto?")).toBe(true);
    expect(pedeEntregaForaDaLoja("vocês entregam em Itaipava?")).toBe(true);
  });

  it("o período do aluguel não é pedido de outro lugar", () => {
    expect(
      pedeEntregaForaDaLoja(
        "Para retirada terça, 12/01, e devolução sexta, 15/01, são 3 diárias.",
      ),
    ).toBe(false);
    expect(pedeEntregaForaDaLoja("O Onix está livre?")).toBe(false);
    expect(pedeEntregaForaDaLoja("a entrega é na terça")).toBe(false);
    expect(pedeEntregaForaDaLoja("retirada na loja")).toBe(false);
  });

  it("a frase entra no prompt da locadora que ainda não a tem", () => {
    expect(regraDeRetiradaParaOPrompt("Você atende o WhatsApp.", ["moope_listar_oferta"])).toContain(
      FALA_RETIRADA_NA_LOJA,
    );
    expect(
      regraDeRetiradaParaOPrompt(`Responda: ${FALA_RETIRADA_NA_LOJA}`, ["moope_listar_oferta"]),
    ).toBe("");
    expect(regraDeRetiradaParaOPrompt("Você atende o WhatsApp.", ["crm_request_human_handoff"])).toBe(
      "",
    );
  });
});
