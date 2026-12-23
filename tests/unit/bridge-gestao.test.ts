import { describe, expect, it, vi } from "vitest";

import { resolverCriterioDeIdentidade } from "@/lib/business-packs/identidade";
import {
  consultarCotacao,
  consultarDisponibilidade,
  consultarFinanceiro,
  consultarLocacao,
  consultarMultas,
  listarOferta,
  listarUnidades,
  lookupLocatario,
  obterSegundaVia,
} from "@/lib/moope/cliente-locadora";
import { fetchMockGestao, MOCK_GESTAO_SECRET, MOCK_LOCATARIO_ID } from "@/lib/moope/mock-gestao";

vi.mock("@/lib/webhooks/secrets", () => ({
  decryptWebhookSecret: vi.fn(async () => MOCK_GESTAO_SECRET),
}));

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

describe("identidade do Bridge", () => {
  it("nome sozinho falha fechado", () => {
    expect(resolverCriterioDeIdentidade({ nome: "Maria" })).toEqual({
      ok: false,
      motivo: "nome_sozinho",
    });
  });

  it("segue a ordem segura", () => {
    expect(resolverCriterioDeIdentidade({ external_id: "ext-1", nome: "Maria" }).ok).toBe(true);
    expect(resolverCriterioDeIdentidade({ telefone: "+5511999887766" })).toMatchObject({
      criterio: "telefone_normalizado",
    });
  });
});

describe("contrato mock da Gestão", () => {
  it("HMAC inválido = 401", async () => {
    const r = await lookupLocatario(
      adminCom(CONN) as never,
      "org-1",
      { phone: "+5511999887766" },
      {
        fetchFn: (input, init) =>
          fetchMockGestao(input, { ...init, headers: { "X-Moope-Signature": "sha256=errado" } }),
      },
    );
    expect(r).toMatchObject({ ok: false, codigo: "nao_autorizado" });
  });

  it("identifica por external_id e lê locação/financeiro/segunda via", async () => {
    const deps = { fetchFn: fetchMockGestao };
    const lookup = await lookupLocatario(adminCom(CONN) as never, "org-1", { external_id: MOCK_LOCATARIO_ID }, deps);
    expect(lookup).toMatchObject({ ok: true, locatario_id: MOCK_LOCATARIO_ID });

    const loc = await consultarLocacao(adminCom(CONN) as never, "org-1", MOCK_LOCATARIO_ID, deps);
    expect(loc.ok).toBe(true);
    if (loc.ok) expect(loc.itens[0]?.veiculo).toBe("Onix");

    const fin = await consultarFinanceiro(adminCom(CONN) as never, "org-1", MOCK_LOCATARIO_ID, deps);
    expect(fin.ok).toBe(true);
    if (fin.ok) {
      expect(fin.parcelas).toHaveLength(1);
      expect(fin.boleto_url).toContain("boleto");
      expect(fin.pix_url).toContain("pix");
    }

    const via = await obterSegundaVia(adminCom(CONN) as never, "org-1", MOCK_LOCATARIO_ID, deps);
    expect(via.ok).toBe(true);
    if (via.ok) expect(via.boleto_url).toBeTruthy();
  });

  it("manda o nome do carro em q e lê alternativas sem FIPE", async () => {
    const urls: string[] = [];
    const fetchFn: typeof fetch = async (input) => {
      const url = String(input);
      urls.push(url);
      const u = new URL(url);
      if (u.pathname === "/api/crm/oferta") {
        return new Response(
          JSON.stringify({
            data: [
              {
                modelo: "Saveiro",
                valor_diario: 150,
                valor_semanal: 900,
                valor_mensal: 2800,
                lugares: 5,
                volta_em: "2026-12-02",
                valor_fipe: 80000,
                valor_compra: 50000,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            situacao: "indisponivel",
            inicio: u.searchParams.get("inicio"),
            fim: u.searchParams.get("fim"),
            alternativas: [{ modelo: "Onix", valor_diario: 180, valor_fipe: 70000 }],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };

    const oferta = await listarOferta(
      adminCom(CONN) as never,
      "org-1",
      { fetchFn },
      { q: " Saveiro " },
    );
    expect(new URL(urls[0]!).searchParams.get("q")).toBe("Saveiro");
    expect(oferta.ok).toBe(true);
    if (oferta.ok) {
      expect(oferta.itens[0]).toMatchObject({
        modelo: "Saveiro",
        valor_diario: 150,
        valor_semanal: 900,
        valor_mensal: 2800,
        lugares: 5,
        volta_em: "2026-12-02",
      });
      expect(oferta.itens[0]).not.toHaveProperty("valor_fipe");
      expect(oferta.itens[0]).not.toHaveProperty("valor_compra");
    }

    const vazio = await listarOferta(adminCom(CONN) as never, "org-1", { fetchFn }, { q: "   " });
    expect(vazio.ok).toBe(true);
    expect(new URL(urls[1]!).searchParams.has("q")).toBe(false);

    const disp = await consultarDisponibilidade(
      adminCom(CONN) as never,
      "org-1",
      { inicio: "2026-11-28", fim: "2026-11-30", q: "Saveiro" },
      { fetchFn },
    );
    const chamada = new URL(urls[2]!);
    expect(chamada.pathname).toBe("/api/crm/disponibilidade");
    expect(chamada.searchParams.get("q")).toBe("Saveiro");
    expect(chamada.searchParams.get("inicio")).toBe("2026-11-28");
    expect(chamada.searchParams.get("fim")).toBe("2026-11-30");
    expect(disp.ok).toBe(true);
    if (disp.ok) {
      expect(disp.situacao).toBe("indisponivel");
      expect(disp.carro).toBe("Saveiro");
      expect(disp.alternativas).toEqual([
        { modelo: "Onix", valor_diario: 180, valor_semanal: null, valor_mensal: null },
      ]);
    }
  });

  it("cotação lê o pacote fechado e não recalcula Pix", async () => {
    const cot = await consultarCotacao(
      adminCom(CONN) as never,
      "org-1",
      { q: "Polo", inicio: "2026-12-29", fim: "2027-01-05", tipo_km: "km_livre" },
      { fetchFn: fetchMockGestao },
    );
    expect(cot.ok).toBe(true);
    if (cot.ok) {
      expect(cot.diarias).toBe(7);
      expect(cot.total).toBe(1539.3);
      expect(cot.valor_pix).toBe(1462.33);
      expect(cot.valor_com_desconto).toBe(1385.37);
    }
    const semCarro = await consultarCotacao(
      adminCom(CONN) as never,
      "org-1",
      { inicio: "2026-12-29", fim: "2027-01-05" },
      { fetchFn: fetchMockGestao },
    );
    expect(semCarro).toMatchObject({ ok: false, codigo: "entrada_invalida" });
  });

  it("sem q a gestão devolve a lista do período em veiculos", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(href);
      expect(url.searchParams.has("q")).toBe(false);
      return new Response(
        JSON.stringify({
          data: {
            inicio: "2026-12-24",
            fim: "2026-12-26",
            veiculos: [
              { modelo: "HB20", status: "DISPONIVEL", valor_diario: 189 },
              { modelo: "Spin", status: "ALUGADO", valor_diario: 269 },
            ],
            alternativas: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };
    const disp = await consultarDisponibilidade(
      adminCom(CONN) as never,
      "org-1",
      { inicio: "2026-12-24", fim: "2026-12-26" },
      { fetchFn },
    );
    expect(disp.ok).toBe(true);
    if (disp.ok) {
      expect(disp.situacao).toBe("disponivel");
      expect(disp.alternativas.map((a) => a.modelo)).toEqual(["HB20"]);
    }
  });

  it("guarda limite de km e pacote de horas e descarta plano sem preço", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const u = new URL(String(input));
      if (u.pathname === "/api/crm/oferta") {
        return new Response(
          JSON.stringify({
            data: [
              {
                modelo: "Onix",
                valor_diario: 210,
                km_limitado: { valor_diario: 120, km_inclusos: 100, periodo: "DIA", km_a_mais: 1 },
                pacote_horas: { valor: 80, horas: 6, km_inclusos: 50, km_a_mais: 1 },
              },
              {
                modelo: "Mobi",
                valor_diario: 90,
                km_limitado: { km_inclusos: 100 },
                pacote_horas: { horas: 6 },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            situacao: "disponivel",
            inicio: "2026-12-20",
            fim: "2026-12-22",
            valor_diario: 210,
            km_limitado: { valor_diario: 120, km_inclusos: 100, periodo: "DIA", km_a_mais: 1 },
            pacote_horas: { valor: 80, horas: 6, km_inclusos: 50, km_a_mais: 1 },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const oferta = await listarOferta(adminCom(CONN) as never, "org-1", { fetchFn });
    expect(oferta.ok).toBe(true);
    if (oferta.ok) {
      expect(oferta.itens[0]?.km_limitado).toEqual({
        valor_diario: 120,
        valor_semanal: null,
        valor_mensal: null,
        km_inclusos: 100,
        periodo: "DIA",
        km_a_mais: 1,
      });
      expect(oferta.itens[0]?.pacote_horas).toEqual({
        valor: 80,
        horas: 6,
        km_inclusos: 50,
        km_a_mais: 1,
      });
      expect(oferta.itens[1]).not.toHaveProperty("km_limitado");
      expect(oferta.itens[1]).not.toHaveProperty("pacote_horas");
    }
    const disp = await consultarDisponibilidade(
      adminCom(CONN) as never,
      "org-1",
      { inicio: "2026-12-20", fim: "2026-12-22", q: "Onix" },
      { fetchFn },
    );
    expect(disp.ok).toBe(true);
    if (disp.ok) {
      expect(disp.km_limitado?.km_inclusos).toBe(100);
      expect(disp.pacote_horas?.horas).toBe(6);
    }
  });

  it("disponibilidade exige período e não inventa frota", async () => {
    const semPeriodo = await consultarDisponibilidade(adminCom(CONN) as never, "org-1", {}, { fetchFn: fetchMockGestao });
    expect(semPeriodo).toEqual({ ok: false, codigo: "entrada_invalida" });

    const com = await consultarDisponibilidade(
      adminCom(CONN) as never,
      "org-1",
      { inicio: "2026-09-20", fim: "2026-09-25", categoria: "suv" },
      { fetchFn: fetchMockGestao },
    );
    expect(com.ok).toBe(true);
    if (com.ok) expect(com.situacao).toBe("disponivel");
  });

  it("409 ambíguo e 404 sem dado", async () => {
    const amb = await lookupLocatario(adminCom(CONN) as never, "org-1", { phone: "+5511999991111" }, { fetchFn: fetchMockGestao });
    expect(amb).toMatchObject({ ok: false, codigo: "ambiguo" });
    const no = await lookupLocatario(adminCom(CONN) as never, "org-1", { phone: "+5511999990000" }, { fetchFn: fetchMockGestao });
    expect(no).toMatchObject({ ok: false, codigo: "nao_encontrado" });
  });

  it("timeout vira indisponivel — não inventa negativo", async () => {
    const r = await consultarMultas(adminCom(CONN) as never, "org-1", MOCK_LOCATARIO_ID, {
      timeoutMs: 1,
      fetchFn: async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        throw new DOMException("aborted", "AbortError");
      },
    });
    expect(r).toMatchObject({ ok: false, codigo: "indisponivel" });
  });

  it("unidades só as que a gestão devolve", async () => {
    const r = await listarUnidades(adminCom(CONN) as never, "org-1", { fetchFn: fetchMockGestao });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.itens[0]?.nome).toBe("Unidade Centro");
  });

  it("sem integração não inventa cliente", async () => {
    const r = await lookupLocatario(adminCom(null) as never, "org-1", { phone: "+5511999887766" });
    expect(r).toEqual({ ok: false, codigo: "sem_integracao" });
  });
});
