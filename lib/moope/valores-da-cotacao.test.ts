import { describe, expect, it } from "vitest";

import type { CotacaoFechada } from "@/lib/moope/cliente-locadora";
import {
  mensagemBateComACotacao,
  reaisDaMensagem,
  valoresDaCotacao,
} from "@/lib/moope/valores-da-cotacao";

const COTACAO: CotacaoFechada = {
  encontrado: true,
  modelo: "POLO TRACK MA",
  placa: "ABC1D23",
  inicio: "2026-12-29",
  fim: "2027-01-05",
  situacao: "disponivel",
  escolher: false,
  planos: [],
  plano_id: "km_livre",
  diarias: 7,
  dias: [
    { data: "2026-12-29", valor_diario: 219.9, tabela: "tabela do veículo", vigencia_inicio: null, vigencia_fim: null },
  ],
  total: 1400,
  pix_percentual: 5,
  valor_pix: 1330,
  desconto_percentual: 10,
  desconto_min_diarias: 7,
  valor_com_desconto: 1260,
  alternativas: [],
};

describe("trava de valor da cotação", () => {
  it("lê R$ no formato brasileiro", () => {
    expect(reaisDaMensagem("Total R$ 1.400,00 e Pix R$ 1.330,00")).toEqual([1400, 1330]);
  });

  it("aceita só os números que o Frotas devolveu", () => {
    const permitidos = valoresDaCotacao(COTACAO);
    expect(mensagemBateComACotacao("Fica R$ 1.400,00, no Pix R$ 1.330,00.", permitidos)).toBe(true);
    expect(mensagemBateComACotacao("Fica R$ 1.539,30.", permitidos)).toBe(false);
  });

  it("sem R$ na mensagem, não barra", () => {
    expect(mensagemBateComACotacao("O Polo está disponível nessas datas.", valoresDaCotacao(COTACAO))).toBe(true);
  });
});
