import { describe, expect, it, vi } from "vitest";

import type { OfertaItem } from "@/lib/moope/cliente-locadora";
import {
  blocoDaPerguntaDeFrota,
  carroOcupadoNoDia,
  lerPerguntaDeFrota,
  opcoesDaLista,
  resolverPerguntaDeFrota,
  textoParaFrota,
} from "@/lib/moope/pergunta-frota";

vi.mock("@/lib/webhooks/secrets", () => ({
  decryptWebhookSecret: vi.fn(async () => "segredo-teste"),
}));

const HOJE = new Date(2026, 10, 23);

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

const SAVEIRO_NA_FROTA = [{ modelo: "Saveiro", status: "DISPONIVEL" }];

function gestao(opcoes: {
  oferta: unknown;
  disponibilidade?: unknown;
  urls?: string[];
}): typeof fetch {
  return async (input) => {
    const url = new URL(String(input));
    opcoes.urls?.push(url.toString());
    const corpo = url.pathname.includes("/oferta")
      ? { data: opcoes.oferta }
      : (opcoes.disponibilidade ?? { data: { situacao: "disponivel" } });
    return new Response(JSON.stringify(corpo), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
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

describe("pergunta de carro na mensagem", () => {
  it("lê a Saveiro e o período 28/11 a 30/11", () => {
    const p = lerPerguntaDeFrota("a Saveiro está livre de 28/11 a 30/11?", HOJE);
    expect(p).toMatchObject({
      q: "Saveiro",
      inicio: "2026-11-28",
      fim: "2026-11-30",
      querDisponibilidade: true,
    });
  });

  it("lê o preço mensal sem inventar data", () => {
    const p = lerPerguntaDeFrota("quanto fica a Saveiro no mês?", HOJE);
    expect(p).toMatchObject({
      q: "Saveiro",
      inicio: null,
      fim: null,
      querPreco: true,
      querDisponibilidade: false,
    });
  });

  it("cumprimento não vira consulta", () => {
    expect(lerPerguntaDeFrota("oi bom dia tudo bem?", HOJE)).toBeNull();
  });

  it("amanhã sozinho não vira consulta de carro", () => {
    expect(lerPerguntaDeFrota("amanhã", HOJE)).toBeNull();
    expect(lerPerguntaDeFrota("e amanhã?", HOJE)).toBeNull();
  });

  it("lê amanhã, depois de amanhã e semana que vem, e a data escrita ganha", () => {
    expect(lerPerguntaDeFrota("a Saveiro está livre amanhã?", HOJE)).toMatchObject({
      q: "Saveiro",
      inicio: "2026-11-24",
      fim: "2026-11-24",
    });
    expect(lerPerguntaDeFrota("a Saveiro depois de amanhã", HOJE)).toMatchObject({
      inicio: "2026-11-25",
      fim: "2026-11-25",
    });
    expect(lerPerguntaDeFrota("Saveiro semana que vem", HOJE)).toMatchObject({
      inicio: "2026-11-30",
      fim: "2026-12-06",
    });
    expect(lerPerguntaDeFrota("Saveiro 28/11 amanhã", HOJE)?.inicio).toBe("2026-11-28");
  });

  it("data sem ano, já passada, vai para o ano seguinte", () => {
    const p = lerPerguntaDeFrota("a Saveiro está livre em 02/01?", new Date(2026, 11, 31));
    expect(p?.inicio).toBe("2027-01-02");
  });

  it("pergunta de lugares não precisa do nome do carro", () => {
    const p = lerPerguntaDeFrota("tem carro para 5 pessoas?", HOJE);
    expect(p).toMatchObject({ q: null, lugares: 5, querVolta: false, querPreco: false });
  });

  it("sábado: hoje até segunda é 12 e 14, não só a segunda", () => {
    const sabado = new Date(2026, 11, 12);
    const p = lerPerguntaDeFrota("quero o Toro de hoje até segunda, 2 diárias", sabado);
    expect(p).toMatchObject({
      q: "Toro",
      inicio: "2026-12-12",
      fim: "2026-12-14",
    });
  });

  it("sábado: segunda a tarde e terça são 14 e 15, não hoje", () => {
    const sabado = new Date(2026, 11, 12);
    expect(sabado.getDay()).toBe(6);
    const p = lerPerguntaDeFrota("Pegaria na segunda a tarde e devolveria na terça.", sabado);
    expect(p).toMatchObject({
      q: null,
      inicio: "2026-12-14",
      fim: "2026-12-15",
    });
  });

  it("mais em conta e uma noite não viram nome de carro", () => {
    const p = lerPerguntaDeFrota("Gostaria do mais em conta, somente para uma noite.", HOJE);
    expect(p?.q).toBeNull();
    expect(p).toMatchObject({ maisEmConta: true, noites: 1, inicio: null });
  });

  it("argo por 2 dias é pedido de carro, e 2 dias não é data", () => {
    const p = lerPerguntaDeFrota("Fita ARGO , 2 DIAS.", HOJE);
    expect(p).toMatchObject({
      q: "Fita ARGO",
      inicio: null,
      fim: null,
      duracaoDias: 2,
      citaCarro: true,
      querDisponibilidade: false,
    });
  });

  it("tem argo pergunta o carro sem pedir data", () => {
    expect(lerPerguntaDeFrota("tem argo?", HOJE)).toMatchObject({
      q: "argo",
      citaCarro: true,
      querDisponibilidade: false,
    });
  });

  it("obrigado não vira carro", () => {
    expect(lerPerguntaDeFrota("obrigado", HOJE)).toBeNull();
  });

  it("quando a Saveiro volta não vira consulta de data", () => {
    const p = lerPerguntaDeFrota("quando a Saveiro volta?", HOJE);
    expect(p).toMatchObject({
      q: "Saveiro",
      querVolta: true,
      querDisponibilidade: false,
      lugares: null,
    });
  });
});

describe("a resposta nasce da consulta, não do 'vou verificar'", () => {
  it("carro alocado: diz que não está disponível e oferece o outro", async () => {
    const urls: string[] = [];
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: {
        data: {
          situacao: "alocado",
          alternativas: [{ modelo: "Onix", valor_diario: 180 }],
        },
      },
      urls,
    });
    const bloco = await blocoDaPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "a Saveiro está livre de 28/11 a 30/11?",
      HOJE,
      { fetchFn },
    );
    const chamada = new URL(urls.find((u) => u.includes("/disponibilidade"))!);
    expect(chamada.pathname).toBe("/api/crm/disponibilidade");
    expect(chamada.searchParams.get("q")).toBe("Saveiro");
    expect(chamada.searchParams.get("inicio")).toBe("2026-11-28");
    expect(chamada.searchParams.get("fim")).toBe("2026-11-30");
    expect(bloco).toMatch(/Saveiro não está disponível/);
    expect(bloco).toMatch(/escolher outro/);
    expect(bloco).toMatch(/Onix/);
    expect(bloco).toMatch(/Não diga que vai verificar com a equipe/);
  });

  it("carro livre: diz que está disponível", async () => {
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: { data: { situacao: "disponivel", preco: 210 } },
    });
    const bloco = await blocoDaPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Saveiro de 28/11 a 30/11",
      HOJE,
      { fetchFn },
    );
    expect(bloco).toMatch(/Saveiro está disponível/);
    expect(bloco).toMatch(/R\$ 210,00/);
    expect(bloco).not.toMatch(/pode dizer que vai verificar/);
  });

  it("mensal vazio não vira número", async () => {
    const fetchFn: typeof fetch = async (input) => {
      expect(new URL(String(input)).searchParams.get("q")).toBe("Saveiro");
      return new Response(
        JSON.stringify({ data: [{ modelo: "Saveiro", valor_diario: 150, valor_mensal: null }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const bloco = await blocoDaPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "quanto fica a Saveiro no mês?",
      HOJE,
      { fetchFn },
    );
    expect(bloco).toMatch(/não trouxe esse valor/);
    expect(bloco).toMatch(/não vira número/);
    expect(bloco).not.toMatch(/150/);
  });

  it("cinco pessoas: fala só o carro cuja ficha cabe", async () => {
    const urls: string[] = [];
    const fetchFn: typeof fetch = async (input) => {
      const url = String(input);
      urls.push(url);
      return new Response(
        JSON.stringify({
          data: [
            { modelo: "Mobi", lugares: 4, valor_diario: 90 },
            { modelo: "Spin", lugares: "7", valor_diario: 220 },
            { modelo: "Saveiro", valor_diario: 150 },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const bloco = await blocoDaPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "tem carro para 5 pessoas?",
      HOJE,
      { fetchFn },
    );
    const chamada = new URL(urls[0]!);
    expect(chamada.pathname).toBe("/api/crm/oferta");
    expect(chamada.searchParams.get("lugares")).toBe("5");
    expect(bloco).toMatch(/Spin \(7 lugares\)/);
    expect(bloco).not.toMatch(/Mobi/);
    expect(bloco).not.toMatch(/Saveiro/);
    expect(bloco).toMatch(/Não diga que vai verificar com a equipe/);
  });

  it("sem lugares na ficha não inventa carro para 5 pessoas", async () => {
    const fetchFn: typeof fetch = async () =>
      new Response(JSON.stringify({ data: [{ modelo: "Saveiro", valor_diario: 150 }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    const bloco = await blocoDaPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "cabem 5 pessoas?",
      HOJE,
      { fetchFn },
    );
    expect(bloco).toMatch(/não trouxe quantos lugares/);
    expect(bloco).toMatch(/Não invente/);
    expect(bloco).not.toMatch(/Saveiro/);
  });

  it("diz o dia em que a Saveiro volta e ignora data mal formada", async () => {
    const urls: string[] = [];
    const fetchFn: typeof fetch = async (input) => {
      urls.push(String(input));
      return new Response(
        JSON.stringify({
          data: [
            { modelo: "Saveiro", status: "ALUGADO", volta_em: "2026-12-02" },
            { modelo: "Onix", status: "ALUGADO", volta_em: "semana que vem" },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const bloco = await blocoDaPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "quando a Saveiro volta?",
      HOJE,
      { fetchFn },
    );
    expect(new URL(urls[0]!).searchParams.get("q")).toBe("Saveiro");
    expect(bloco).toMatch(/Saveiro volta em 02\/12\/2026/);
    expect(bloco).not.toMatch(/Onix/);
    expect(bloco).toMatch(/Não diga que vai verificar com a equipe/);
  });

  it("carro alocado com volta_em fala a data na mesma frase", async () => {
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: {
        data: { situacao: "indisponivel", volta_em: "2026-12-02", alternativas: ["Onix"] },
      },
    });
    const bloco = await blocoDaPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "a Saveiro está livre de 28/11 a 30/11?",
      HOJE,
      { fetchFn },
    );
    expect(bloco).toMatch(/não está disponível/);
    expect(bloco).toMatch(/Volta em 02\/12\/2026/);
    expect(bloco).toMatch(/Onix/);
  });
});

describe("fala pronta, sem modelo", () => {
  it("carro livre vira a frase do cliente e não a instrução interna", async () => {
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: { data: { situacao: "disponivel", preco: 210 } },
    });
    const resolucao = await resolverPerguntaDeFrota(
      adminCom({ ...CONN, resposta_direta: true }) as never,
      "org-1",
      "Saveiro de 28/11 a 30/11",
      HOJE,
      { fetchFn },
    );
    expect(resolucao.fala).toBe(
      "Saveiro está disponível de 28/11/2026 a 30/11/2026. O valor é R$ 210,00.",
    );
    expect(resolucao.fala).not.toMatch(/equipe|Consulta ao Frotas|Não diga/);
  });

  it("lê a diária que a gestão manda dentro do carro, e não inventa o mensal", async () => {
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: {
        data: {
          situacao: "disponivel",
          veiculos: [{ modelo: "Saveiro", valor_diario: 210, valor_mensal: null }],
        },
      },
    });
    const resolucao = await resolverPerguntaDeFrota(
      adminCom({ ...CONN, resposta_direta: true }) as never,
      "org-1",
      "Saveiro de 28/11 a 30/11",
      HOJE,
      { fetchFn },
    );
    expect(resolucao.fala).toBe(
      "Saveiro está disponível de 28/11/2026 a 30/11/2026. Diária R$ 210,00.",
    );
    expect(resolucao.fala).not.toMatch(/Mensal|mês/);
  });

  it("sem as datas confere a frota e não diz que está livre", async () => {
    const urls: string[] = [];
    const resolucao = await resolverPerguntaDeFrota(
      adminCom({ ...CONN, resposta_direta: true }) as never,
      "org-1",
      "a Saveiro está livre?",
      HOJE,
      { fetchFn: gestao({ oferta: SAVEIRO_NA_FROTA, urls }) },
    );
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(false);
    expect(resolucao.fala).toBe(
      "Temos Saveiro. Para ver se fica livre, me fala o dia de início e o dia de fim.",
    );
    expect(resolucao.fala).not.toMatch(/está disponível/);
  });

  it("preço mensal vazio não vira frase pronta", async () => {
    const fetchFn: typeof fetch = async () =>
      new Response(
        JSON.stringify({ data: [{ modelo: "Saveiro", valor_diario: 150, valor_mensal: null }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const resolucao = await resolverPerguntaDeFrota(
      adminCom({ ...CONN, resposta_direta: true }) as never,
      "org-1",
      "quanto fica a Saveiro no mês?",
      HOJE,
      { fetchFn },
    );
    expect(resolucao.fala).toBeNull();
    expect(resolucao.instrucao).toMatch(/não vira número/);
  });

  it("desligada, o fato de frota ainda sai na frase — a IA não reescreve", async () => {
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: { data: { situacao: "disponivel", preco: 210 } },
    });
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Saveiro de 28/11 a 30/11",
      HOJE,
      { fetchFn },
    );
    expect(resolucao.fala).toBe(
      "Saveiro está disponível de 28/11/2026 a 30/11/2026. O valor é R$ 210,00.",
    );
    expect(resolucao.jaConsultadas).toEqual([
      "moope_listar_oferta",
      "moope_consultar_disponibilidade",
    ]);
  });

  it("o bloco do bot manda a frase mesmo com o interruptor desligado", async () => {
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: { data: { situacao: "disponivel", preco: 210 } },
    });
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Saveiro de 28/11 a 30/11",
      HOJE,
      { fetchFn, exigirInterruptor: false },
    );
    expect(resolucao.fala).toBe(
      "Saveiro está disponível de 28/11/2026 a 30/11/2026. O valor é R$ 210,00.",
    );
  });

  it("Facejus não recebe a frase mesmo com o campo marcado", async () => {
    const fetchFn = gestao({
      oferta: SAVEIRO_NA_FROTA,
      disponibilidade: { data: { situacao: "disponivel", preco: 210 } },
    });
    const resolucao = await resolverPerguntaDeFrota(
      adminCom({ ...CONN, kind: "juridico", resposta_direta: true }) as never,
      "org-1",
      "Saveiro de 28/11 a 30/11",
      HOJE,
      { fetchFn },
    );
    expect(resolucao.fala).toBeNull();
  });

  it("Fita ARGO por 2 dias, fora da frota, não pede data e não vira Fiat", async () => {
    const urls: string[] = [];
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Fita ARGO , 2 DIAS.",
      HOJE,
      { fetchFn: gestao({ oferta: [{ modelo: "Onix", status: "DISPONIVEL" }], urls }) },
    );
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(false);
    expect(resolucao.fala).toMatch(/^Não temos Fita ARGO na frota\./);
    expect(resolucao.fala).toMatch(/Onix/);
    expect(resolucao.fala).not.toMatch(/Fiat|disponível|início/);
  });

  it("a busca com o nome errado ainda acha o Argo na lista inteira", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      const data = url.searchParams.get("q")
        ? []
        : [{ modelo: "Fiat Argo", status: "ALUGADO", volta_em: "2026-12-14" }];
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Fita ARGO , 2 DIAS.",
      HOJE,
      { fetchFn },
    );
    expect(resolucao.fala).toBe("Temos Fiat Argo, mas está alugado. Libera em 14/12/2026.");
    expect(resolucao.fala).not.toMatch(/disponível/);
  });

  it("argo na frota pede as datas e usa o nome da gestão", async () => {
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Fita ARGO , 2 DIAS.",
      HOJE,
      { fetchFn: gestao({ oferta: [{ modelo: "Fiat Argo", status: "DISPONIVEL" }] }) },
    );
    expect(resolucao.fala).toBe(
      "Temos Fiat Argo. Para ver se fica livre, me fala o dia de início e o dia de fim.",
    );
    expect(resolucao.fala).not.toMatch(/está disponível/);
  });

  it("com data marcada, carro fora da frota não herda um disponível da outra consulta", async () => {
    const urls: string[] = [];
    const resolucao = await resolverPerguntaDeFrota(
      adminCom({ ...CONN, resposta_direta: true }) as never,
      "org-1",
      "a Saveiro está livre de 28/11 a 30/11?",
      HOJE,
      {
        fetchFn: gestao({
          oferta: [{ modelo: "Onix", status: "DISPONIVEL" }],
          disponibilidade: { data: { situacao: "disponivel", preco: 210 } },
          urls,
        }),
      },
    );
    expect(resolucao.fala).toMatch(/Não temos Saveiro na frota/);
    expect(resolucao.fala).toMatch(/Onix/);
    expect(resolucao.fala).toMatch(/para 28\/11\/2026/);
    expect(resolucao.fala).not.toMatch(/Saveiro está disponível|Saveiro está livre/);
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(false);
  });

  it("a data no turno seguinte carrega o carro dito antes, e oi não carrega", () => {
    const comData = textoParaFrota(
      [
        { direction: "inbound", body: "Fita ARGO , 2 DIAS." },
        { direction: "outbound", body: "me fala o dia de início e o de fim" },
        { direction: "inbound", body: "de 15/12 a 17/12" },
      ],
      HOJE,
    );
    expect(comData).toMatch(/Fita ARGO/);
    expect(comData).toMatch(/15\/12/);
    expect(
      textoParaFrota(
        [
          { direction: "inbound", body: "Fita ARGO , 2 DIAS." },
          { direction: "inbound", body: "oi" },
        ],
        HOJE,
      ),
    ).toBe("oi");
  });

  const SABADO = new Date(2026, 11, 12);

  function jsonGestao(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  }

  it("a cliente que já disse segunda não ouve 'hoje', e o não dela não deixa o atendimento mudo", async () => {
    const SABADO_MANHA = new Date(2026, 11, 12);
    const historico = [
      { direction: "inbound", body: "Gostaria do mais em conta, somente para uma noite." },
      { direction: "outbound", body: "Para uma noite, a opção mais em conta é o grupo econômico, como Gol ou Kwid." },
      { direction: "inbound", body: "Pegaria na segunda a tarde e devolveria na terça." },
      { direction: "outbound", body: "Você quis dizer retirada hoje, sábado (12/12)?" },
      { direction: "inbound", body: "Não." },
      { direction: "inbound", body: "Preciso para segunda feira a tarde." },
    ];
    const frota = [
      { modelo: "Spin", status: "ALUGADO", volta_em: "2026-12-14", valor_diario: 200 },
      { modelo: "Mobi", status: "DISPONIVEL", valor_diario: 90 },
    ];
    async function responder(ate: number) {
      const fetchFn: typeof fetch = async (input) => {
        const url = new URL(String(input));
        if (url.pathname.includes("/oferta")) {
          return jsonGestao({ data: frota });
        }
        if (url.pathname.includes("/disponibilidade")) {
          return jsonGestao({ data: { situacao: "disponivel", preco: 90 } });
        }
        return jsonGestao({ error: "nao_encontrado" }, 404);
      };
      return resolverPerguntaDeFrota(
        adminCom(CONN) as never,
        "org-1",
        textoParaFrota(historico.slice(0, ate), SABADO_MANHA),
        SABADO_MANHA,
        { fetchFn },
      );
    }
    const naSegunda = await responder(3);
    expect(naSegunda.fala).toMatch(/14\/12\/2026/);
    expect(naSegunda.fala).toMatch(/15\/12\/2026/);
    expect(naSegunda.fala).toMatch(/Mobi/);
    expect(naSegunda.fala).not.toMatch(/hoje|Gol|Kwid|12\/12\/2026/);
    const noNao = await responder(5);
    expect(noNao.fala).toMatch(/14\/12\/2026/);
    expect(noNao.fala).not.toMatch(/hoje|12\/12\/2026/);
    const reforco = await responder(6);
    expect(reforco.fala).toMatch(/14\/12\/2026/);
    expect(reforco.fala).toMatch(/15\/12\/2026/);
    expect(reforco.fala).not.toMatch(/hoje|Gol/);
  });

  it("qualquer carro alugado até dia 14 não sai disponível de hoje até segunda", async () => {
    const modelos = ["Spin", "Toro", "HB20", "Cronos"];
    for (const modelo of modelos) {
      let consultouPeriodo = false;
      const fetchFn: typeof fetch = async (input) => {
        const url = new URL(String(input));
        if (url.pathname.includes("/disponibilidade")) {
          consultouPeriodo = true;
          return jsonGestao({ data: { situacao: "disponivel", preco: 389.9 } });
        }
        if (url.pathname.includes("/oferta")) {
          return jsonGestao({
            data: [{ modelo, status: "ALUGADO", volta_em: "2026-12-14", valor_diario: 389.9 }],
          });
        }
        return jsonGestao({ error: "nao_encontrado" }, 404);
      };
      const resolucao = await resolverPerguntaDeFrota(
        adminCom(CONN) as never,
        "org-1",
        `quero o ${modelo} de hoje até segunda, 2 diárias`,
        SABADO,
        { fetchFn },
      );
      expect(consultouPeriodo, modelo).toBe(false);
      expect(resolucao.fala, modelo).toMatch(new RegExp(`Temos ${modelo}, mas está alugado`));
      expect(resolucao.fala, modelo).toMatch(/Libera em 14\/12\/2026/);
      expect(resolucao.fala, modelo).not.toMatch(/disponível|caução|Pix|km limitado|seguro incluso/);
    }
  });

  it("status disponível com contrato ativo até dia 14 não libera a segunda", async () => {
    let consultouPeriodo = false;
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/oferta")) {
        return jsonGestao({
          data: [{ modelo: "Chevrolet Spin", placa: "RUR6G15", status: "DISPONIVEL", valor_diario: 200 }],
        });
      }
      if (url.pathname.endsWith("/locacoes")) {
        return jsonGestao({
          data: [{
            locacao_id: "LOC-118/2026",
            status: "Ativo",
            termino: "2026-12-14",
            placa: "RUR6G15",
            veiculo: "Spin",
          }],
        });
      }
      if (url.pathname.endsWith("/locatario")) {
        return jsonGestao({ data: { locatario_id: "loc-1", nome: "Adriano", contrato_status: "ativo" } });
      }
      if (url.pathname.includes("/disponibilidade")) {
        consultouPeriodo = true;
        return jsonGestao({ data: { situacao: "disponivel", preco: 200 } });
      }
      return jsonGestao({ error: "nao_encontrado" }, 404);
    };
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Gostaria do mais em conta na segunda e devolvo na terça.",
      SABADO,
      { fetchFn },
    );
    expect(consultouPeriodo).toBe(false);
    expect(resolucao.fala).toMatch(/Chevrolet Spin está alugado/);
    expect(resolucao.fala).toMatch(/14\/12\/2026/);
    expect(resolucao.fala).not.toMatch(/disponível|12\/12\/2026|Gol|Kwid/);
  });

  it("o mais barato alugado não é oferecido; o livre no período sim", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/oferta")) {
        return jsonGestao({
          data: [
            { modelo: "Chevrolet Spin", status: "ALUGADO", volta_em: "2026-12-14", valor_diario: 50 },
            { modelo: "Renault Kwid", status: "DISPONIVEL", valor_diario: 90 },
          ],
        });
      }
      if (url.pathname.includes("/disponibilidade")) {
        expect(url.searchParams.get("q")).toBe("Renault Kwid");
        expect(url.searchParams.get("inicio")).toBe("2026-12-14");
        expect(url.searchParams.get("fim")).toBe("2026-12-15");
        return jsonGestao({ data: { situacao: "disponivel", preco: 90 } });
      }
      return jsonGestao({ error: "nao_encontrado" }, 404);
    };
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "mais em conta na segunda e devolvo na terça",
      SABADO,
      { fetchFn },
    );
    expect(resolucao.fala).toMatch(/Renault Kwid/);
    expect(resolucao.fala).toMatch(/14\/12\/2026/);
    expect(resolucao.fala).toMatch(/15\/12\/2026/);
    expect(resolucao.fala).toMatch(/Spin está alugado/);
    expect(resolucao.fala).not.toMatch(/Gol|hoje/);
  });

  it("sem data, mais em conta não diz que está livre", async () => {
    let consultouPeriodo = false;
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/disponibilidade")) consultouPeriodo = true;
      if (url.pathname.includes("/oferta")) {
        return jsonGestao({
          data: [
            { modelo: "Chevrolet Spin", status: "ALUGADO", volta_em: "2026-12-14", valor_diario: 50 },
            { modelo: "Renault Kwid", status: "DISPONIVEL", valor_diario: 90 },
          ],
        });
      }
      return jsonGestao({ error: "nao_encontrado" }, 404);
    };
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "Gostaria do mais em conta, somente para uma noite.",
      SABADO,
      { fetchFn },
    );
    expect(consultouPeriodo).toBe(false);
    expect(resolucao.fala).toMatch(/Renault Kwid/);
    expect(resolucao.fala).toMatch(/dia de retirada/);
    expect(resolucao.fala).not.toMatch(/está disponível|Gol/);
  });

  it("cumprimento não consulta e não tem frase", async () => {
    const resolucao = await resolverPerguntaDeFrota(
      adminCom({ ...CONN, resposta_direta: true }) as never,
      "org-1",
      "oi bom dia",
      HOJE,
    );
    expect(resolucao).toEqual({ instrucao: "", fala: null, jaConsultadas: [] });
  });
});

function ficha(parcial: Partial<OfertaItem> & { modelo: string }): OfertaItem {
  return {
    marca: null,
    ano: null,
    placa: null,
    valor_diario: null,
    valor_semanal: null,
    valor_mensal: null,
    lugares: null,
    volta_em: null,
    status: "DISPONIVEL",
    propulsao: null,
    eletrico: false,
    opcionais: null,
    foto_url: null,
    ...parcial,
  };
}

describe("opções saem da lista, não do modelo", () => {
  const RETIRADA = "2026-12-14";

  it("prefere o preço mais perto e, se ninguém está livre, o que libera primeiro", () => {
    const lista = [
      ficha({ modelo: "Spin", status: "ALUGADO", volta_em: "2026-12-20", valor_diario: 200, lugares: 7 }),
      ficha({ modelo: "Cronos", status: "DISPONIVEL", valor_diario: 190, lugares: 5 }),
      ficha({ modelo: "Kwid", status: "DISPONIVEL", valor_diario: 90, lugares: 5 }),
      ficha({ modelo: "Mobi", status: "DISPONIVEL", valor_diario: 80, lugares: 4 }),
      ficha({ modelo: "Onix", status: "DISPONIVEL", valor_diario: 400, lugares: 5 }),
    ];
    const parecidos = opcoesDaLista(lista, RETIRADA, (item) => item.modelo === "Spin", lista[0]!);
    expect(parecidos.map((opcao) => opcao.modelo)).toEqual(["Cronos", "Kwid", "Mobi"]);
    expect(parecidos.every((opcao) => opcao.papel === "livre")).toBe(true);

    const todosFora = lista.map((item) =>
      ficha({ ...item, status: "ALUGADO", volta_em: item.modelo === "Onix" ? "2026-12-15" : item.volta_em ?? "2026-12-18" }),
    );
    const libera = opcoesDaLista(todosFora, RETIRADA, () => false, null);
    expect(libera.map((opcao) => opcao.modelo)).toEqual(["Onix", "Cronos", "Kwid"]);
    expect(libera.every((opcao) => opcao.papel === "libera")).toBe(true);
  });

  it("disponibilidade mentindo disponível não libera carro alugado até o dia 14", async () => {
    let consultouPeriodo = false;
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/disponibilidade")) {
        consultouPeriodo = true;
        return new Response(
          JSON.stringify({ data: { situacao: "disponivel", preco: 200, alternativas: [{ modelo: "Gol" }] } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.pathname.includes("/oferta")) {
        return new Response(
          JSON.stringify({
            data: [
              { modelo: "Spin", status: "ALUGADO", volta_em: "2026-12-14", valor_diario: 200, lugares: 7 },
              { modelo: "Onix", status: "DISPONIVEL", valor_diario: 180, lugares: 5 },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "nao_encontrado" }), { status: 404 });
    };
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      "quero o Spin na segunda e devolvo na terça",
      new Date(2026, 11, 12),
      { fetchFn },
    );
    expect(consultouPeriodo).toBe(false);
    expect(resolucao.fala).toMatch(/Temos Spin, mas está alugado/);
    expect(resolucao.fala).toMatch(/Libera em 14\/12\/2026/);
    expect(resolucao.fala).toMatch(/Onix/);
    expect(resolucao.fala).toMatch(/para 14\/12\/2026/);
    expect(resolucao.fala).not.toMatch(/Gol|está disponível|está livre/);
  });
});

describe("frotas aleatórias não deixam a frase mentir", () => {
  const MODELOS = ["Spin", "Kwid", "Mobi", "Onix", "Gol", "HB20", "Cronos", "Argo", "Strada", "Toro"];
  const RETIRADA = "2026-12-14";
  const SABADO = new Date(2026, 11, 12);

  function mulberry32(seed: number): () => number {
    let estado = seed >>> 0;
    return () => {
      estado = (estado + 0x6d2b79f5) >>> 0;
      let t = Math.imul(estado ^ (estado >>> 15), estado | 1);
      t = (t + Math.imul(t ^ (t >>> 7), estado | 61)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isoMaisDias(base: string, dias: number): string {
    const [ano, mes, dia] = base.split("-").map(Number);
    const data = new Date(Date.UTC(ano!, mes! - 1, dia!));
    data.setUTCDate(data.getUTCDate() + dias);
    return data.toISOString().slice(0, 10);
  }

  function diaBr(iso: string): string {
    const [ano, mes, dia] = iso.split("-");
    return `${dia}/${mes}/${ano}`;
  }

  it("quarenta frotas: disponível só se a lista libera, e modelo citado está nela", async () => {
    const rand = mulberry32(20261212);
    const falhas: string[] = [];
    for (let caso = 0; caso < 40; caso += 1) {
      const tamanho = 3 + Math.floor(rand() * 6);
      const nomes = [...MODELOS].sort(() => rand() - 0.5).slice(0, tamanho);
      const frota = nomes.map((modelo) => {
        const alugado = rand() < 0.6;
        const volta = isoMaisDias("2026-12-12", Math.floor(rand() * 12) - 2);
        return {
          modelo,
          status: alugado ? "ALUGADO" : "DISPONIVEL",
          volta_em: alugado ? volta : null,
          valor_diario: 40 + Math.floor(rand() * 260),
          lugares: [4, 5, 7][Math.floor(rand() * 3)],
        };
      });
      const pedidoFora = rand() < 0.35;
      const pedido = pedidoFora ? "Compass" : frota[Math.floor(rand() * frota.length)]!.modelo;
      const fetchFn: typeof fetch = async (input) => {
        const url = new URL(String(input));
        if (url.pathname.includes("/oferta")) {
          return new Response(JSON.stringify({ data: frota }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        if (url.pathname.includes("/disponibilidade")) {
          return new Response(
            JSON.stringify({
              data: { situacao: "disponivel", preco: 1, alternativas: [{ modelo: "Gol Quadrado" }] },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ error: "nao_encontrado" }), { status: 404 });
      };
      const resolucao = await resolverPerguntaDeFrota(
        adminCom(CONN) as never,
        "org-1",
        `quero o ${pedido} na segunda e devolvo na terça`,
        SABADO,
        { fetchFn },
      );
      const fala = resolucao.fala ?? "";
      const naLista = new Set(frota.map((item) => item.modelo));
      const citados = [...MODELOS, "Compass", "Gol Quadrado"].filter((nome) => fala.includes(nome));
      for (const nome of citados) {
        if (nome === pedido && fala.includes(`Não temos ${pedido}`)) continue;
        if (!naLista.has(nome)) {
          falhas.push(`caso ${caso}: citou ${nome} fora da lista. fala=${fala}`);
        }
      }
      const livre = fala.match(/([A-Za-z0-9]+) está (?:disponível|livre)/);
      if (livre) {
        const modelo = livre[1]!;
        const item = frota.find((carro) => carro.modelo === modelo);
        if (!item || carroOcupadoNoDia(ficha(item), RETIRADA)) {
          falhas.push(`caso ${caso}: chamou ${modelo} de livre. fala=${fala}`);
        }
      }
      if (pedidoFora && !fala.includes(`Não temos ${pedido}`)) {
        falhas.push(`caso ${caso}: não recusou ${pedido}. fala=${fala}`);
      }
      const itemPedido = frota.find((carro) => carro.modelo === pedido);
      if (itemPedido && carroOcupadoNoDia(ficha(itemPedido), RETIRADA)) {
        if (new RegExp(`${pedido} está (?:disponível|livre)`).test(fala)) {
          falhas.push(`caso ${caso}: ${pedido} alugado foi chamado de livre. fala=${fala}`);
        }
        if (!/alugado/.test(fala)) falhas.push(`caso ${caso}: não disse alugado. fala=${fala}`);
        if (itemPedido.volta_em && itemPedido.volta_em < "9999-01-01") {
          const dia = diaBr(itemPedido.volta_em);
          if (!fala.includes(`Libera em ${dia}`)) {
            falhas.push(`caso ${caso}: libera deveria ser ${dia}. fala=${fala}`);
          }
        }
      }
      for (const achado of fala.matchAll(/([A-Za-z0-9]+) libera em (\d{2}\/\d{2}\/\d{4})/g)) {
        const modelo = achado[1]!;
        const item = frota.find((carro) => carro.modelo === modelo);
        if (!item || !item.volta_em || diaBr(item.volta_em) !== achado[2]) {
          falhas.push(`caso ${caso}: data de ${modelo} não bate. fala=${fala}`);
        }
      }
    }
    expect(falhas).toEqual([]);
  });
});

describe("pedidos do balcão: dia, natal, van e o que libera primeiro", () => {
  const SABADO = new Date(2026, 11, 12);

  function jsonGestao(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  }

  const FROTA = [
    { modelo: "Mobi", status: "DISPONIVEL", valor_diario: 90, lugares: 4, opcionais: "ar condicionado" },
    { modelo: "Onix", status: "ALUGADO", volta_em: "2026-12-20", valor_diario: 140, lugares: 5, opcionais: "ar condicionado" },
    { modelo: "Spin", status: "ALUGADO", volta_em: "2026-12-18", valor_diario: 220, lugares: 7, opcionais: "ar condicionado" },
    { modelo: "Cronos", status: "ALUGADO", volta_em: "2026-12-28", valor_diario: 160, lugares: 5, opcionais: null },
    { modelo: "Toro", status: "ALUGADO", volta_em: "2026-12-26", valor_diario: 250, lugares: 5, opcionais: null },
    { modelo: "HB20", status: "ALUGADO", volta_em: "2027-01-02", valor_diario: 130, lugares: 5, opcionais: null },
  ];

  function gestaoDaFrota(frota: unknown, urls: string[]): typeof fetch {
    return async (input) => {
      const url = new URL(String(input));
      urls.push(url.pathname);
      if (url.pathname.includes("/oferta")) return jsonGestao({ data: frota });
      if (url.pathname.includes("/disponibilidade")) {
        return jsonGestao({ data: { situacao: "disponivel", preco: 999, alternativas: [{ modelo: "Gol Quadrado" }] } });
      }
      return jsonGestao({ error: "nao_encontrado" }, 404);
    };
  }

  async function falaDe(texto: string, frota: unknown = FROTA): Promise<{ fala: string | null; urls: string[] }> {
    const urls: string[] = [];
    const resolucao = await resolverPerguntaDeFrota(
      adminCom(CONN) as never,
      "org-1",
      texto,
      SABADO,
      { fetchFn: gestaoDaFrota(frota, urls) },
    );
    return { fala: resolucao.fala, urls };
  }

  it("lê terça de manhã, mais de 4, semana de natal, 25/12 e o typo lauagr sem virar modelo", () => {
    expect(lerPerguntaDeFrota("um caroo com ar condicionado pra terca feira periodo da manha", SABADO)).toMatchObject({
      q: null,
      inicio: "2026-12-15",
      fim: "2026-12-15",
      querAr: true,
      querManha: true,
    });
    expect(
      lerPerguntaDeFrota("pede um carro garnde para mais de 4 pessoas, para a semana de natal", SABADO),
    ).toMatchObject({
      q: null,
      lugares: 5,
      inicio: "2026-12-21",
      fim: "2026-12-27",
    });
    expect(lerPerguntaDeFrota("quero carro para pegar no dia 25/12 o que tem ai para lauagr", SABADO)).toMatchObject({
      q: null,
      inicio: "2026-12-25",
      fim: "2026-12-25",
    });
    expect(lerPerguntaDeFrota("quero carro para pegar no dia 31/12", SABADO)).toMatchObject({
      q: null,
      inicio: "2026-12-31",
    });
    expect(lerPerguntaDeFrota("tem Van para alugar e qual o valor", SABADO)).toMatchObject({ q: "Van" });
  });

  it("terça de manhã com ar: só o que a ficha marca, e o alugado entra pela data mais cedo", async () => {
    const { fala, urls } = await falaDe("um caroo com ar condicionado pra terca feira periodo da manha");
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(false);
    expect(fala).toBe(
      "No dia 15/12/2026, de manhã, livre na lista: Mobi (R$ 90,00/dia), 4 lugares, ar-condicionado. O primeiro a liberar é Spin, em 18/12/2026; Onix libera em 20/12/2026.",
    );
  });

  it("semana de natal para mais de 4: Spin libera antes do Onix; Toro ainda está fora", async () => {
    const { fala, urls } = await falaDe("pede um carro garnde para mais de 4 pessoas, para a semana de natal");
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(false);
    expect(fala).toBe(
      "De 21/12/2026 a 27/12/2026, livre na lista: Spin (R$ 220,00/dia), 7 lugares; Onix (R$ 140,00/dia), 5 lugares. O primeiro a liberar é Toro, em 26/12/2026; Cronos libera em 28/12/2026; HB20 libera em 02/01/2027.",
    );
    expect(fala).not.toMatch(/Mobi|ar-condicionado|disponível/);
  });

  it("25/12 oferece quem já voltou e, entre os alugados, o Toro antes do Cronos", async () => {
    const { fala } = await falaDe("quero carro para pegar no dia 25/12 o que tem ai para lauagr");
    expect(fala).toBe(
      "No dia 25/12/2026, livre na lista: Mobi (R$ 90,00/dia), 4 lugares; Spin (R$ 220,00/dia), 7 lugares; Onix (R$ 140,00/dia), 5 lugares. O primeiro a liberar é Toro, em 26/12/2026; Cronos libera em 28/12/2026; HB20 libera em 02/01/2027.",
    );
    expect(fala).not.toMatch(/lauagr|disponível|Gol/);
  });

  it("31/12 o HB20 ainda não voltou; é ele o primeiro a liberar", async () => {
    const { fala } = await falaDe("quero carro para pegar no dia 31/12");
    expect(fala).toBe(
      "No dia 31/12/2026, livre na lista: Mobi (R$ 90,00/dia), 4 lugares; Spin (R$ 220,00/dia), 7 lugares; Onix (R$ 140,00/dia), 5 lugares; Toro (R$ 250,00/dia), 5 lugares; Cronos (R$ 160,00/dia), 5 lugares. O primeiro a liberar é HB20, em 02/01/2027.",
    );
  });

  it("não tem Van: recusa o nome e oferece o que está livre na lista", async () => {
    const { fala, urls } = await falaDe("tem Van para alugar e qual o valor");
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(false);
    expect(fala).toMatch(/^Não temos Van na frota\./);
    expect(fala).toMatch(/Mobi/);
    expect(fala).not.toMatch(/disponível|Gol|R\$ 999/);
  });

  it("Van alugada: diz a diária da ficha e o dia em que libera", async () => {
    const comVan = [
      ...FROTA,
      { modelo: "Van", status: "ALUGADO", volta_em: "2026-12-22", valor_diario: 350, lugares: 15, opcionais: null },
    ];
    const { fala, urls } = await falaDe("tem Van para alugar e qual o valor", comVan);
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(false);
    expect(fala).toMatch(/Temos Van, mas está alugado\. Libera em 22\/12\/2026/);
    expect(fala).toMatch(/Van: R\$ 350,00 por dia/);
    expect(fala).not.toMatch(/disponível|caução|Pix/);
  });

  it("na terça, se ninguém está livre, a oferta é o modelo que libera mais cedo", async () => {
    const todosFora = FROTA.map((item) =>
      item.modelo === "Mobi" ? { ...item, status: "ALUGADO", volta_em: "2026-12-16" } : item,
    );
    const { fala } = await falaDe("quero um carro pra terca feira de manha", todosFora);
    expect(fala).toBe(
      "No dia 15/12/2026, de manhã, nenhum livre na lista. O primeiro a liberar é Mobi, em 16/12/2026; Spin libera em 18/12/2026; Onix libera em 20/12/2026.",
    );
  });

  it("já viram o valor não é um carro chamado viram", async () => {
    expect(lerPerguntaDeFrota("já viram o valor?", SABADO)).toBeNull();
    const { fala } = await falaDe("já viram o valor?");
    expect(fala).toBeNull();
  });

  it("estou vendo aqui e retirar no dia não viram modelo", async () => {
    expect(lerPerguntaDeFrota("Estou vendo qui", SABADO)).toBeNull();
    const vendo = await falaDe("Estou vendo qui");
    expect(vendo.fala).toBeNull();
    const { fala } = await falaDe("quero retirar no dia 14/12");
    expect(fala).not.toMatch(/Não temos retirar/);
    expect(fala).toMatch(/14\/12\/2026/);
    expect(fala).toMatch(/Mobi/);
  });

  it("o aviso de mídia não vira modelo, e a legenda com a Saveiro continua", () => {
    const quadro =
      "[Mídia do cliente: ele enviou uma imagem e o sistema já processou o conteúdo pra você. " +
      "Trate o texto abaixo como se você mesma tivesse visto/ouvido — NUNCA responda que não consegue ver/ouvir mídia. " +
      "Comente ou use o conteúdo naturalmente.]\nLegenda do cliente: a Saveiro está livre de 28/11 a 30/11?";
    expect(lerPerguntaDeFrota(quadro, HOJE)).toMatchObject({
      q: "Saveiro",
      inicio: "2026-11-28",
      fim: "2026-11-30",
    });
    expect(lerPerguntaDeFrota(quadro, HOJE)?.q).not.toMatch(/Mídia|cliente|enviou/i);
  });

  it("a continuação do Polo nas datas novas não desiste da frota", async () => {
    const dia = new Date(2026, 11, 14);
    const texto = "Pode ser o polo\nBom dia, quero alugar de 29/12 a 05/01";
    const lida = lerPerguntaDeFrota(texto, dia);
    expect(lida?.q).toBe("polo");
    expect(lida).toMatchObject({ inicio: "2026-12-29", fim: "2027-01-05" });
    const polo = {
      modelo: "POLO TRACK MA",
      status: "DISPONIVEL",
      placa: "ABC1D23",
      valor_diario: 219.9,
      valor_mensal: 3790,
    };
    const urls: string[] = [];
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      urls.push(url.pathname);
      if (url.pathname.includes("/oferta")) {
        return new Response(JSON.stringify({ data: [polo, ...FROTA] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("/disponibilidade")) {
        return new Response(JSON.stringify({ data: { situacao: "disponivel", preco: 219.9 } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("falhou", { status: 500 });
    };
    const resolucao = await resolverPerguntaDeFrota(adminCom(CONN) as never, "org-1", texto, dia, {
      fetchFn,
    });
    expect(resolucao.fala).toMatch(/POLO TRACK MA está disponível de 29\/12\/2026 a 05\/01\/2027/);
    expect(resolucao.fala).not.toMatch(/Não consegui consultar/);
    expect(urls.some((u) => u.includes("/disponibilidade"))).toBe(true);
  });

  it("se a data também não responde, a lista do período sai no lugar da desistência", async () => {
    const dia = new Date(2026, 11, 14);
    const texto = "Pode ser o polo\nBom dia, quero alugar de 29/12 a 05/01";
    const polo = {
      modelo: "POLO TRACK MA",
      status: "DISPONIVEL",
      placa: "ABC1D23",
      valor_diario: 219.9,
      valor_mensal: 3790,
    };
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/oferta")) {
        return new Response(JSON.stringify({ data: [polo, ...FROTA] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("falhou", { status: 500 });
    };
    const resolucao = await resolverPerguntaDeFrota(adminCom(CONN) as never, "org-1", texto, dia, {
      fetchFn,
    });
    expect(resolucao.fala).toMatch(/De 29\/12\/2026 a 05\/01\/2027, livre na lista/);
    expect(resolucao.fala).toMatch(/POLO TRACK MA/);
    expect(resolucao.fala).not.toMatch(/Não consegui consultar/);
  });

  it("o valor do período é a diária, não a mensalidade", async () => {
    const dia = new Date(2026, 11, 14);
    const texto = "Pode ser o polo\nBom dia, quero alugar de 29/12 a 05/01\nQual o valor?";
    const polo = {
      modelo: "POLO TRACK MA",
      status: "DISPONIVEL",
      valor_diario: 219.9,
      valor_mensal: 3790,
    };
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/oferta")) {
        return new Response(JSON.stringify({ data: [polo] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("/disponibilidade")) {
        return new Response(JSON.stringify({ data: { situacao: "disponivel", preco: 219.9 } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("/cotacao")) {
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
            dias: [{ data: "2026-12-29", valor_diario: 219.9, tabela: "tabela do veículo" }],
            total: 1400,
            pix_percentual: 5,
            valor_pix: 1330,
            desconto_percentual: 10,
            valor_com_desconto: 1260,
            planos: [],
            alternativas: [],
          },
        }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("falhou", { status: 500 });
    };
    const resolucao = await resolverPerguntaDeFrota(adminCom(CONN) as never, "org-1", texto, dia, {
      fetchFn,
    });
    expect(resolucao.fala).toMatch(/Diárias: 7/);
    expect(resolucao.fala).toMatch(/1\.400,00/);
    expect(resolucao.fala).toMatch(/1\.330,00/);
    expect(resolucao.fala).toMatch(/1\.260,00/);
    expect(resolucao.fala).not.toMatch(/1\.539,30/);
    expect(resolucao.fala).not.toMatch(/3\.790/);
    expect(resolucao.fala).not.toMatch(/Não consegui consultar/);
  });

  it("com datas, se a cotação do Frotas falha, o CRM não multiplica a diária", async () => {
    const dia = new Date(2026, 11, 14);
    const texto = "Pode ser o polo\nBom dia, quero alugar de 29/12 a 05/01\nQual o valor?";
    const polo = {
      modelo: "POLO TRACK MA",
      status: "DISPONIVEL",
      valor_diario: 219.9,
      valor_mensal: 3790,
    };
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/oferta")) {
        return new Response(JSON.stringify({ data: [polo] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("/disponibilidade")) {
        return new Response(JSON.stringify({ data: { situacao: "disponivel", preco: 219.9 } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("falhou", { status: 500 });
    };
    const resolucao = await resolverPerguntaDeFrota(adminCom(CONN) as never, "org-1", texto, dia, {
      fetchFn,
    });
    expect(resolucao.fala ?? "").not.toMatch(/1\.539,30/);
    expect(resolucao.instrucao).toMatch(/não voltou|Não invente/i);
  });

  it("Parati nomeada continua fora da frota, sem a palavra vou", async () => {
    const { fala } = await falaDe("vou Parati, qual o valor?");
    expect(fala).toMatch(/^Não temos Parati na frota\./);
    expect(fala).not.toMatch(/\bvou\b/i);
  });

  it("vcs é vocês: não vira modelo, e a lista não começa com Não temos vcs", async () => {
    const lida = lerPerguntaDeFrota("Qual carro vcs tem disponível", SABADO);
    expect(lida?.q).toBeNull();
    const { fala } = await falaDe("Qual carro vcs tem disponível");
    expect(fala).not.toMatch(/vcs/i);
    expect(fala).not.toMatch(/Não temos/);
    expect(fala).toMatch(/Mobi/);
  });

  it("o 7 lugares pedido antes continua quando a frase seguinte diz vcs", async () => {
    const texto = textoParaFrota(
      [
        { direction: "inbound", body: "Faz favor me passa o orçamento do econômico e do 7 lugares" },
        { direction: "inbound", body: "Qual carro vcs tem disponível" },
      ],
      SABADO,
    );
    const lida = lerPerguntaDeFrota(texto, SABADO);
    expect(lida?.q).toBeNull();
    expect(lida?.lugares).toBe(7);
    expect(lida?.maisEmConta).toBe(true);
    const { fala } = await falaDe(texto);
    expect(fala).not.toMatch(/vcs/i);
    expect(fala).not.toMatch(/Não temos/);
    expect(fala).toMatch(/Spin \(7 lugares\), alugado/);
    expect(fala).toMatch(/Mobi/);
    expect(fala).not.toMatch(/GOL|HB20/);
  });

  it("a data que a resposta já combinou volta, e uma palavra que não é carro não toma o lugar", async () => {
    const dia = new Date(2026, 11, 14);
    const texto = textoParaFrota(
      [
        {
          direction: "outbound",
          body: "Para retirada sexta, 18/12, e devolução quarta, 23/12, serão 5 diárias. Você prefere um carro econômico, automático ou para 7 pessoas?",
        },
        { direction: "inbound", body: "Faz favor me passa o orçamento do econômico e do 7 lugares" },
        { direction: "inbound", body: "Qual carro vcs tem disponível" },
      ],
      dia,
    );
    const lida = lerPerguntaDeFrota(texto, dia);
    expect(lida?.q).toBeNull();
    expect(lida?.lugares).toBe(7);
    expect(lida?.inicio).toBe("2026-12-18");
    expect(lida?.fim).toBe("2026-12-23");
    const urls: string[] = [];
    const resolucao = await resolverPerguntaDeFrota(adminCom(CONN) as never, "org-1", texto, dia, {
      fetchFn: gestaoDaFrota(FROTA, urls),
    });
    expect(resolucao.fala).toMatch(/18\/12\/2026/);
    expect(resolucao.fala).toMatch(/23\/12\/2026/);
    expect(resolucao.fala).toMatch(/Spin/);
    expect(resolucao.fala).not.toMatch(/vcs/i);
    expect(resolucao.fala).not.toMatch(/Não temos/);
  });

  it("palavra solta depois de carro não vira modelo: a lista responde, sem Não temos", async () => {
    const { fala } = await falaDe("Qual carro blz tem disponível");
    expect(fala).not.toMatch(/blz/i);
    expect(fala).not.toMatch(/Não temos/);
    expect(fala).toMatch(/Mobi/);
  });
});
