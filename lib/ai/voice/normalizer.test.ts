import { describe, expect, it } from "vitest";

import {
  gerarFalaCurtaDoCombo,
  normalizarTextoParaFala,
} from "./normalizer";

describe("normalizarTextoParaFala", () => {
  it("limpa Markdown, links e emojis preservando pontuação natural", () => {
    const entrada =
      "Olá! *Tudo bem?* Confira em https://exemplo.com.br/plano — temos _vagas_ hoje 🚀✨";
    const saida = normalizarTextoParaFala(entrada);
    expect(saida).not.toContain("*");
    expect(saida).not.toContain("_");
    expect(saida).not.toContain("https://");
    expect(saida).not.toContain("🚀");
    expect(saida).toContain("Olá!");
    expect(saida).toContain("Tudo bem?");
    expect(saida).toContain("temos vagas hoje");
  });

  it("expande valores em reais corretamente para fala em PT-BR", () => {
    expect(normalizarTextoParaFala("O plano custa R$ 1.850,00 por mês.")).toContain(
      "mil oitocentos e cinquenta reais",
    );
    expect(normalizarTextoParaFala("Taxa única de R$ 1,50.")).toContain(
      "um real e cinquenta centavos",
    );
    expect(normalizarTextoParaFala("Desconto de R$ 0,90 hoje.")).toContain(
      "noventa centavos",
    );
    expect(normalizarTextoParaFala("Fica R$ 200 na promoção.")).toContain(
      "duzentos reais",
    );
  });

  it("expande datas, horários, porcentagens e abreviações comuns", () => {
    const saida = normalizarTextoParaFala(
      "Agendado para 18/05 às 14h30 com 15% de desconto. Obs.: 30 min e 120 km livres.",
    );
    expect(saida).toContain("dezoito de maio");
    expect(saida).toContain("catorze e meia");
    expect(saida).toContain("quinze por cento");
    expect(saida).toContain("observação");
    expect(saida).toContain("trinta minutos");
    expect(saida).toContain("120 quilômetros");
  });

  it("aplica o dicionário de pronúncia da organização sem diferenciar maiúsculas", () => {
    const saida = normalizarTextoParaFala(
      "Na FIPE o modelo da ACME já está disponível.",
      [
        { escrito: "FIPE", falar: "Fípe" },
        { escrito: "ACME", falar: "Ácme" },
      ],
    );
    expect(saida).toContain("Fípe");
    expect(saida).toContain("Ácme");
    expect(saida).not.toContain("FIPE");
  });

  it("gera frase curta e segura no modo combo sem inventar números", () => {
    const comboValores = gerarFalaCurtaDoCombo("Cotação: R$ 1.500,00 à vista");
    expect(comboValores).toContain("valores certinhos aqui na tela");
    expect(comboValores).not.toMatch(/\d/);
    expect(gerarFalaCurtaDoCombo("Chave Pix: 12345")).toContain(
      "dados de pagamento",
    );
    expect(gerarFalaCurtaDoCombo("Veja em https://loja.exemplo.com")).toContain(
      "link certinho aqui por escrito",
    );
  });
});
