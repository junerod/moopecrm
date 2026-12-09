import { describe, expect, it, vi } from "vitest";

import { lerPerguntaDeCadastro, resolverPerguntaDeCadastro } from "@/lib/moope/pergunta-cadastro";

vi.mock("@/lib/webhooks/secrets", () => ({
  decryptWebhookSecret: vi.fn(async () => "segredo-teste"),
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
  resposta_direta: true,
};

const CAPAZ = { boleto: true, contrato: true, documentos: true };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("pergunta de cadastro", () => {
  it("não trata pergunta de carro como boleto", () => {
    expect(lerPerguntaDeCadastro("a Saveiro está livre de 28/11 a 30/11?")).toBeNull();
  });

  it("lê boleto, pix, contrato e documento", () => {
    expect(lerPerguntaDeCadastro("manda a segunda via e o pix")).toMatchObject({
      boleto: true,
      pix: true,
      contrato: false,
      documentos: false,
    });
    expect(lerPerguntaDeCadastro("qual a placa do meu carro")).toMatchObject({ contrato: true });
    expect(lerPerguntaDeCadastro("meus documentos")).toMatchObject({ documentos: true });
    expect(lerPerguntaDeCadastro("quanto devo")).toMatchObject({ atraso: true, boleto: false });
  });

  it("interruptor desligado consulta e guarda o fato para a IA", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/crm/locatario") {
        return json({ data: { locatario_id: "128", nome: "Ana" } });
      }
      if (url.pathname.endsWith("/segunda-via")) {
        return json({
          data: {
            boleto_url: "https://gestao.exemplo/boleto/128",
            pix_url: null,
            portal_url: null,
          },
        });
      }
      return json({ error: "rota" }, 404);
    };
    const r = await resolverPerguntaDeCadastro(
      adminCom({ ...CONN, resposta_direta: false }) as never,
      "org-1",
      "manda o boleto",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(r.fala).toBeNull();
    expect(r.instrucao).toMatch(/https:\/\/gestao\.exemplo\/boleto\/128/);
    expect(r.jaConsultadas).toContain("moope_obter_segunda_via");
  });

  it("Facejus não recebe a frase mesmo com o campo ligado", async () => {
    const fetchFn = vi.fn<typeof fetch>();
    const r = await resolverPerguntaDeCadastro(
      adminCom({ ...CONN, kind: "juridico" }) as never,
      "org-1",
      "manda o boleto",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(r.fala).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("manda o boleto que veio e não inventa o PIX", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/crm/locatario") {
        return json({ data: { locatario_id: "128", nome: "Ana" } });
      }
      if (url.pathname.endsWith("/segunda-via")) {
        return json({
          data: {
            boleto_url: "https://gestao.exemplo/boleto/128",
            pix_url: null,
            portal_url: "https://gestao.exemplo/portal/128",
          },
        });
      }
      return json({ error: "rota" }, 404);
    };
    const boleto = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "manda o boleto",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(boleto.fala).toBe("Segunda via do boleto: https://gestao.exemplo/boleto/128");

    const pix = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "manda o pix",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(pix.fala).toBeNull();
    expect(pix.instrucao).toMatch(/PIX pedido não tem link https/);
    expect(pix.jaConsultadas).toContain("moope_obter_segunda_via");
  });

  it("contrato sem data de fim não ganha dia, e o valor não entra na frase", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/crm/locatario") {
        return json({ data: { locatario_id: "128", nome: "Ana" } });
      }
      if (url.pathname.endsWith("/locacoes")) {
        return json({
          data: [{
            id: "c-1",
            status: "ativo",
            data_inicio: "2026-11-01",
            modelo: "Saveiro",
            placa: "ABC1D23",
            valor: 2800,
          }],
        });
      }
      return json({ error: "rota" }, 404);
    };
    const r = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "qual a placa do meu carro",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(r.fala).toBe("Sua locação: Saveiro, placa ABC1D23, ativo, desde 01/11/2026.");
    expect(r.fala).not.toMatch(/2\.800|2800|R\$/);
  });

  it("documento vazio não vira frase", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/crm/locatario") {
        return json({ data: { locatario_id: "128", nome: "Ana" } });
      }
      if (url.pathname.endsWith("/documentos")) return json({ data: [] });
      return json({ error: "rota" }, 404);
    };
    const r = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "meus documentos",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(r.fala).toBeNull();
  });

  it("segunda via ausente usa o boleto que o retrato já tinha", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/crm/locatario") {
        return json({ data: { locatario_id: "128", nome: "Ana" } });
      }
      if (url.pathname.endsWith("/segunda-via")) return json({ error: "ausente" }, 404);
      if (url.pathname.endsWith("/retrato")) {
        return json({
          data: {
            nome: "Ana",
            boleto_url: "https://gestao.exemplo/boleto/128",
            amount_cents: 18000,
            days_late: 4,
          },
        });
      }
      return json({ error: "rota" }, 404);
    };
    const boleto = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "manda o boleto",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(boleto.fala).toBe("Segunda via do boleto: https://gestao.exemplo/boleto/128");

    const atraso = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "quanto devo",
      "+5511999998888",
      CAPAZ,
      { fetchFn },
    );
    expect(atraso.fala).toBe("Em aberto: R$ 180,00. Atraso de 4 dias.");
  });

  it("sem telefone e sem cadastro a frase não sai", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => json({ error: "nao_encontrado" }, 404));
    const semFone = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "manda o boleto",
      null,
      CAPAZ,
      { fetchFn },
    );
    expect(semFone.fala).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();

    const sumido = await resolverPerguntaDeCadastro(
      adminCom(CONN) as never,
      "org-1",
      "manda o boleto",
      "+5511999990000",
      CAPAZ,
      { fetchFn },
    );
    expect(sumido.fala).toBeNull();
    expect(sumido.instrucao).toMatch(/não está no cadastro/);
    expect(sumido.jaConsultadas).toContain("moope_obter_segunda_via");
  });
});
