import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "lib/assessor");

import { describe, expect, it } from "vitest";

import { DESTINOS_FLUXO_COMERCIAL, type AssessorContact } from "./config";
import {
  EVENTO_ALERTA_LEAD,
  aindaPorEnviar,
  chaveTelefone,
  destinoCompativelComPedido,
  destinosLiberadosDoLead,
  fecharTentativa,
  lerPayloadAlerta,
  sessaoDaPropriaOrganizacao,
  soEnviaParaLiberados,
  statusDepoisDaTentativa,
} from "./destino";

const JORGE = "+5548999870341";
const COMERCIAL = "+556192089343";
const TATIANA = "+5531984246434";

function contato(phone: string, leadEnabled: boolean): AssessorContact {
  return { id: phone, name: "", phone, leadEnabled, replyEnabled: false, copyEnabled: false };
}

describe("o destino do aviso é o número pedido", () => {
  it("não troca o telefone por um @lid de outra conversa", () => {
    const pedido = "5548999870341@c.us";
    expect(destinoCompativelComPedido(pedido, "235587596492898@lid")).toBe(pedido);
    expect(destinoCompativelComPedido(pedido, "5548999870341@c.us")).toBe("5548999870341@c.us");
    expect(destinoCompativelComPedido("5561996715985@c.us", "556196715985@c.us")).toBe(
      "556196715985@c.us",
    );
  });
});

describe("alerta de lead só para o cadastro", () => {
  it("não acrescenta os números fixos do comercial", () => {
    const destinos = destinosLiberadosDoLead([
      contato(JORGE, true),
      contato(TATIANA, false),
    ]);
    expect(destinos).toEqual([JORGE]);
    for (const fixo of DESTINOS_FLUXO_COMERCIAL) {
      expect(destinos.map(chaveTelefone)).not.toContain(chaveTelefone(fixo));
    }
  });

  it("ignora quem não ligou o alerta de lead", () => {
    expect(destinosLiberadosDoLead([contato("11988887777", false)])).toEqual([]);
  });

  it("recusa número que não está liberado, mesmo que peçam para enviar", () => {
    expect(soEnviaParaLiberados([TATIANA, JORGE, COMERCIAL], [JORGE])).toEqual([JORGE]);
  });
});

describe("a linha de envio é a da própria organização", () => {
  it("não pega o comercial de outra empresa", () => {
    const sessoes = [
      {
        organization_id: "moope",
        status: "WORKING",
        nome_da_sessao: "org_moope_comercial",
        archived_at: null,
      },
      {
        organization_id: "rodrigues",
        status: "WORKING",
        nome_da_sessao: "org_rodrigues",
        archived_at: null,
      },
    ];
    expect(sessaoDaPropriaOrganizacao(sessoes, "rodrigues")).toBe("org_rodrigues");
    expect(
      sessaoDaPropriaOrganizacao(
        [
          {
            organization_id: "moope",
            status: "WORKING",
            nome_da_sessao: "org_moope_comercial",
            archived_at: null,
          },
        ],
        "rodrigues",
      ),
    ).toBeNull();
  });

  it("sessão caída ou arquivada não serve", () => {
    expect(
      sessaoDaPropriaOrganizacao(
        [
          {
            organization_id: "rodrigues",
            status: "FAILED",
            nome_da_sessao: "org_rodrigues",
            archived_at: null,
          },
          {
            organization_id: "rodrigues",
            status: "WORKING",
            nome_da_sessao: "org_arquivada",
            archived_at: "2026-12-02T00:00:00Z",
          },
        ],
        "rodrigues",
      ),
    ).toBeNull();
  });
});

describe("falha volta para a fila e não se perde", () => {
  const agora = Date.parse("2026-12-02T16:00:00Z");

  it("quem não recebeu continua pendente", () => {
    const fechamento = fecharTentativa({
      liberados: [JORGE],
      entreguesAntes: [],
      resultados: [{ phone: JORGE, ok: false }],
      agora,
    });
    expect(fechamento.status).toBe("retry");
    expect(statusDepoisDaTentativa(fechamento.status)).toBe("pending");
    expect(fechamento.retry_at).toBe(new Date(agora + 60_000).toISOString());
    expect(fechamento.entregues).toEqual([]);
  });

  it("acerto num número não liberado não conta e não dispensa o cadastro", () => {
    const fechamento = fecharTentativa({
      liberados: [JORGE],
      entreguesAntes: [],
      resultados: [
        { phone: COMERCIAL, ok: true },
        { phone: JORGE, ok: false },
      ],
      agora,
    });
    expect(fechamento.entregues).not.toContain(chaveTelefone(COMERCIAL));
    expect(fechamento.status).toBe("retry");
    expect(aindaPorEnviar([JORGE], fechamento.entregues)).toEqual([JORGE]);
  });

  it("quem já recebeu não entra de novo; o que falta continua", () => {
    const fechamento = fecharTentativa({
      liberados: [JORGE, TATIANA],
      entreguesAntes: [chaveTelefone(TATIANA)],
      resultados: [{ phone: JORGE, ok: true }],
      agora,
    });
    expect(fechamento.status).toBe("ok");
    expect(statusDepoisDaTentativa(fechamento.status)).toBe("done");
    expect(aindaPorEnviar([JORGE, TATIANA], fechamento.entregues)).toEqual([]);
  });

  it("cadastro esvaziado encerra sem enviar para sobra", () => {
    const fechamento = fecharTentativa({
      liberados: [],
      entreguesAntes: [],
      resultados: [{ phone: COMERCIAL, ok: true }],
      agora,
    });
    expect(fechamento.status).toBe("ok");
    expect(fechamento.detail).toBe("sem_destino_liberado");
    expect(fechamento.entregues).toEqual([]);
  });

  it("payload sem texto não vira aviso", () => {
    expect(lerPayloadAlerta({ conversation_id: "x" })).toBeNull();
    expect(lerPayloadAlerta({ texto: "oi", conversation_id: "c", entregues: [JORGE] })?.entregues).toEqual([
      JORGE,
    ]);
  });
});

describe("o código de envio não volta a escolher a linha pelo sufixo", () => {
  it("o envio filtra organização e cadastro", () => {
    const nome = readdirSync(DIR).find(
      (f) => f.startsWith("aviso-") && f.endsWith(".ts") && !f.endsWith(".test.ts"),
    );
    expect(nome).toBeTruthy();
    const src = readFileSync(join(DIR, nome!), "utf8");
    expect(src).not.toContain("2089343");
    expect(src).toContain("sessaoDaPropriaOrganizacao");
    expect(src).toContain("soEnviaParaLiberados");
    expect(src).toContain('eq("organization_id", organizationId)');
  });

  it("o alerta de lead não usa a lista fixa e o evento tem consumidor", () => {
    const avisar = readFileSync(join(DIR, "avisar.ts"), "utf8");
    const inicio = avisar.indexOf("export async function avisarAssessorSeClienteNovo");
    const fim = avisar.indexOf("export async function avisarAssessorSeLeadRespondeu");
    const trecho = avisar.slice(inicio, fim);
    expect(trecho).not.toContain("destinatariosDoAviso");
    expect(trecho).not.toContain("DESTINOS_FLUXO_COMERCIAL");
    expect(avisar).not.toContain("ehFluxoComercialMoope");
    expect(trecho).toContain("enfileirarAlertaDeLead");

    const fila = readFileSync(join(DIR, "fila-lead.ts"), "utf8");
    expect(fila).not.toContain("DESTINOS_FLUXO_COMERCIAL");
    expect(fila).not.toContain("2089343");
    expect(fila).not.toContain('"dead"');
    expect(fila).toContain("destinosLiberadosDoLead");
    expect(EVENTO_ALERTA_LEAD.endsWith("_requested")).toBe(true);
  });
});
