import { describe, expect, it, vi } from "vitest";

import {
  FALA_COTACAO_AUSENTE,
  FALA_COTACAO_FECHADA,
  blocoDaCotacaoDoTurno,
  pedidoDeCotacao,
  textoDaCotacao,
  tipoKmDaMensagem,
  textoParaCotacao,
} from "@/lib/moope/cotacao-do-turno";
import type { CotacaoFechada } from "@/lib/moope/cliente-locadora";

vi.mock("@/lib/webhooks/secrets", () => ({
  decryptWebhookSecret: vi.fn(async () => "segredo-teste"),
}));

const HOJE = new Date(2026, 11, 14);

function adminCom(conexao: Record<string, unknown> | null) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: conexao, error: null }),
            }),
          }),
        }),
      }),
    }),
  };
}

const CONN = {
  id: "cx",
  organization_id: "org-1",
  kind: "locadora",
  partner_webhook_url: "https://gestao.exemplo/api/crm/events/9",
  partner_api_url: "https://gestao.exemplo",
  inbound_key_prefix: "mop_aa",
  inbound_key_hash: "hh",
  outbound_secret_enc: "\\x00",
  status: "active",
};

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
    { data: "2026-12-31", valor_diario: 263.88, tabela: "Réveillon", vigencia_inicio: "2026-12-31", vigencia_fim: "2027-01-02" },
  ],
  total: 1400,
  pix_percentual: 5,
  valor_pix: 1330,
  desconto_percentual: 10,
  desconto_min_diarias: 7,
  valor_com_desconto: 1260,
  alternativas: [],
};

describe("cotação do turno — a Cloe só copia", () => {
  it("lê Polo, datas e km limitado", () => {
    expect(pedidoDeCotacao("Pode ser o polo de 29/12 a 05/01 com km limitado", HOJE)).toMatchObject({
      q: "polo",
      inicio: "2026-12-29",
      fim: "2027-01-05",
      tipo_km: "km_limitado",
    });
    expect(tipoKmDaMensagem("a Saveiro está livre amanhã?")).toBeUndefined();
  });

  it("sem carro ou sem datas, não consulta", () => {
    expect(pedidoDeCotacao("quais carros vocês têm?", HOJE)).toBeNull();
    expect(pedidoDeCotacao("quanto fica o polo?", HOJE)).toBeNull();
  });

  it("a data da mensagem seguinte puxa o carro do turno anterior", () => {
    const texto = textoParaCotacao(
      [
        { direction: "inbound", body: "Pode ser o polo" },
        { direction: "inbound", body: "quero alugar de 29/12 a 05/01" },
      ],
      HOJE,
    );
    expect(pedidoDeCotacao(texto, HOJE)).toMatchObject({
      q: "polo",
      inicio: "2026-12-29",
      fim: "2027-01-05",
    });
  });

  it("o texto copia o pacote e não multiplica 219,90 × 7", () => {
    const texto = textoDaCotacao(COTACAO);
    expect(texto).toContain(FALA_COTACAO_FECHADA);
    expect(texto).toMatch(/Diárias: 7/);
    expect(texto).toMatch(/Total: R\$\s*1\.400,00/);
    expect(texto).toMatch(/Pix \(5%\): R\$\s*1\.330,00/);
    expect(texto).toMatch(/a partir de 7 diárias/);
    expect(texto).toMatch(/1\.260,00/);
    expect(texto).toMatch(/Réveillon/);
    expect(texto).not.toMatch(/1\.539,30/);
  });

  it("consulta o GET da cotação e injeta o bloco para copiar", async () => {
    const urls: string[] = [];
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      urls.push(url.pathname + url.search);
      return new Response(JSON.stringify({
        data: {
          encontrado: true,
          modelo: "POLO TRACK MA",
          inicio: "2026-12-29",
          fim: "2027-01-05",
          situacao: "disponivel",
          escolher: false,
          plano_id: "km_livre",
          diarias: 7,
          dias: COTACAO.dias,
          total: 1400,
          pix_percentual: 5,
          valor_pix: 1330,
          desconto_percentual: 10,
          valor_com_desconto: 1260,
          planos: [],
          alternativas: [],
        },
      }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const bloco = await blocoDaCotacaoDoTurno(
      adminCom(CONN) as never,
      "org-1",
      "Pode ser o polo\nBom dia, quero alugar de 29/12 a 05/01",
      HOJE,
      { fetchFn },
    );
    expect(urls.some((u) => u.startsWith("/api/crm/cotacao"))).toBe(true);
    expect(urls.some((u) => u.includes("q=polo") || u.includes("q=Polo"))).toBe(true);
    expect(bloco.instrucao).toContain(FALA_COTACAO_FECHADA);
    expect(bloco.instrucao).toMatch(/1\.400,00/);
    expect(bloco.jaConsultadas).toEqual(["moope_consultar_cotacao"]);
  });

  it("falha do Frotas fecha a conta: não inventa total", async () => {
    const fetchFn: typeof fetch = async () => new Response("falhou", { status: 500 });
    const bloco = await blocoDaCotacaoDoTurno(
      adminCom(CONN) as never,
      "org-1",
      "Pode ser o polo de 29/12 a 05/01. Qual o valor?",
      HOJE,
      { fetchFn },
    );
    expect(bloco.instrucao).toBe(FALA_COTACAO_AUSENTE);
    expect(bloco.instrucao).not.toMatch(/1\.539/);
  });

  it("dois planos sem tipo de km não escolhem sozinhos", () => {
    const texto = textoDaCotacao({
      ...COTACAO,
      escolher: true,
      plano_id: null,
      total: null,
      valor_pix: null,
      valor_com_desconto: null,
      planos: [
        { plano_id: "km_livre", plano_nome: "Km livre", diarias: 7, total: 1400, valor_pix: 1330, pix_percentual: 5, desconto_percentual: 10, desconto_min_diarias: 7, valor_com_desconto: 1260, km_texto: "Km livre", dias: [] },
        { plano_id: "km_limitado", plano_nome: "Até 100 km por dia", diarias: 7, total: 1200, valor_pix: 1140, pix_percentual: 5, desconto_percentual: 10, desconto_min_diarias: 7, valor_com_desconto: 1080, km_texto: "700 km inclusos", dias: [] },
      ],
    });
    expect(texto).toMatch(/Não escolha sozinho/);
    expect(texto).toMatch(/Km livre/);
    expect(texto).toMatch(/Até 100 km/);
  });

  it("sem percentual no pacote, o texto não inventa 5% nem 10%", () => {
    const texto = textoDaCotacao({
      ...COTACAO,
      pix_percentual: null,
      valor_pix: 1330,
      desconto_percentual: null,
      desconto_min_diarias: null,
      valor_com_desconto: 1260,
    });
    expect(texto).toMatch(/Pix: R\$\s*1\.330,00/);
    expect(texto).not.toMatch(/5%/);
    expect(texto).not.toMatch(/10%/);
    expect(texto).not.toMatch(/a partir de 7/);
  });

  it("sem Pix e sem desconto no pacote, o texto não fala desses valores", () => {
    const texto = textoDaCotacao({
      ...COTACAO,
      pix_percentual: null,
      valor_pix: null,
      desconto_percentual: null,
      desconto_min_diarias: null,
      valor_com_desconto: null,
    });
    expect(texto).toMatch(/Total: R\$\s*1\.400,00/);
    expect(texto).not.toMatch(/Pix:/);
    expect(texto).not.toMatch(/Desconto/);
  });
});
