import { describe, expect, it } from "vitest";

import {
  contradizValorDaEquipe,
  equipePrometeuContinuar,
  vetoDaFalaContraAEquipe,
} from "./fala-que-nao-desfaz-a-equipe";

describe("fala que não desfaz a equipe", () => {
  it("barra a IA que confirma o orçamento antigo depois da tabela nova", () => {
    const tabela =
      "Anúncio da Absoluta Rent a Car para locação de um Hyundai HB20 1.0 por 9 diárias: valor total de R$ 2.789,10, ou R$ 2.649,65 à vista";
    const rascunho =
      "Se o Polo não estiver disponível, a substituição mantém essa mesma condição de valor. A imagem não altera o orçamento de R$ 2.348,19.";
    expect(contradizValorDaEquipe(rascunho, [tabela])).toBe(true);
    expect(
      vetoDaFalaContraAEquipe({
        rascunho,
        textosDaEquipe: [tabela],
        ultimoTextoDaEquipe: tabela,
      })?.code,
    ).toBe("valor_da_equipe");
  });

  it("deixa passar quando a IA repete o valor que a equipe mandou", () => {
    expect(
      contradizValorDaEquipe("Mantendo essa mesma condição de R$ 319,00 a diária.", [
        "A diária da Saveiro é R$ 319,00.",
      ]),
    ).toBe(false);
  });

  it("barra o encerramento depois que a equipe prometeu continuar", () => {
    expect(equipePrometeuContinuar("Pelé vai falar com você aí, só um minutinho.")).toBe(true);
    expect(
      vetoDaFalaContraAEquipe({
        rascunho: "Tudo bem. Espero que dê certo por aí. Se precisar falar sobre a locação, me chama por aqui.",
        textosDaEquipe: [],
        ultimoTextoDaEquipe: "Pelé vai falar com você aí, só um minutinho.",
      })?.code,
    ).toBe("equipe_ainda_continua");
  });

  it("não barra conversa comum", () => {
    expect(
      vetoDaFalaContraAEquipe({
        rascunho: "O PIX da caução caiu. Qualquer coisa me chama.",
        textosDaEquipe: [],
        ultimoTextoDaEquipe: null,
      }),
    ).toBeNull();
  });
});
