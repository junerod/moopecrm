import { describe, expect, it } from "vitest";

import {
  cicloSdrLigado,
  decidirProjecaoDoCicloSdr,
  projetarCicloSdrSeLigado,
} from "./ciclo-sdr";

const DEMANDA_VAZIA = { id: "dem-1", proximo_passo: null };
const DEMANDA_HUMANA = { id: "dem-1", proximo_passo: "Ligar amanhã cedo" };

describe("ciclo SDR — o padrão não muda o que já existe", () => {
  it("organização sem a chave, ou com ligado diferente de true, fica desligada", () => {
    expect(cicloSdrLigado(null)).toBe(false);
    expect(cicloSdrLigado({})).toBe(false);
    expect(cicloSdrLigado({ ciclo_sdr: { ligado: false } })).toBe(false);
    expect(cicloSdrLigado({ ciclo_sdr: { ligado: "true" } })).toBe(false);
    expect(cicloSdrLigado({ ciclo_sdr: true })).toBe(false);
    expect(cicloSdrLigado({ ciclo_sdr: { ligado: true } })).toBe(true);
  });

  it("desligado não grava, mesmo com proposta e card vazio", () => {
    expect(
      decidirProjecaoDoCicloSdr({
        ligado: false,
        propostaReescrita: true,
        proposta: "Enviar a proposta",
        demandasAbertas: [DEMANDA_VAZIA],
      }),
    ).toEqual({ acao: "nada", motivo: "desligado" });
  });

  it("ligado grava só quando o card ainda não tem próximo passo", () => {
    expect(
      decidirProjecaoDoCicloSdr({
        ligado: true,
        propostaReescrita: true,
        proposta: "  Enviar a proposta  ",
        demandasAbertas: [DEMANDA_VAZIA],
      }),
    ).toEqual({ acao: "gravar", demandaId: "dem-1", texto: "Enviar a proposta" });
  });

  it("ligado não troca passo que uma pessoa já escreveu", () => {
    expect(
      decidirProjecaoDoCicloSdr({
        ligado: true,
        propostaReescrita: true,
        proposta: "Outro passo",
        demandasAbertas: [DEMANDA_HUMANA],
      }),
    ).toEqual({ acao: "nada", motivo: "passo_ja_existe" });
  });

  it("não adivinha quando há duas demandas abertas, nem cria demanda", () => {
    expect(
      decidirProjecaoDoCicloSdr({
        ligado: true,
        propostaReescrita: true,
        proposta: "Enviar a proposta",
        demandasAbertas: [],
      }),
    ).toEqual({ acao: "nada", motivo: "sem_demanda" });
    expect(
      decidirProjecaoDoCicloSdr({
        ligado: true,
        propostaReescrita: true,
        proposta: "Enviar a proposta",
        demandasAbertas: [DEMANDA_VAZIA, { id: "dem-2", proximo_passo: null }],
      }),
    ).toEqual({ acao: "nada", motivo: "ambiguo" });
  });
});

type Chamada = { text: string; values: unknown[] };

function bancoFalso(opts: {
  settings: unknown;
  demandas: Array<{ id: string; proximo_passo: string | null }>;
  updateVolta?: Array<{ id: string }>;
}) {
  const chamadas: Chamada[] = [];
  const db = {
    query: async (text: string, values?: unknown[]) => {
      chamadas.push({ text, values: values ?? [] });
      if (text.includes("from organizations")) {
        return { rows: [{ settings: opts.settings }], rowCount: 1 };
      }
      if (text.includes("from demandas")) {
        return { rows: opts.demandas, rowCount: opts.demandas.length };
      }
      if (text.includes("update demandas")) {
        const volta = opts.updateVolta ?? [{ id: "dem-1" }];
        return { rows: volta, rowCount: volta.length };
      }
      if (text.includes("update lead_state")) {
        return { rows: [{ next_action: null, next_action_seq: 2 }], rowCount: 1 };
      }
      if (text.includes("from crm_leads")) {
        return { rows: [], rowCount: 0 };
      }
      if (text.includes("from crm_pipelines")) {
        return { rows: [], rowCount: 0 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
  return { db, chamadas };
}

describe("ciclo SDR — a projeção respeita o comando", () => {
  const estado = { next_action: "Enviar a proposta", next_action_seq: 1 };

  it("desligado lê a organização e não toca demanda nem proposta", async () => {
    const { db, chamadas } = bancoFalso({
      settings: { ai_mode: "autonomous" },
      demandas: [DEMANDA_VAZIA],
    });
    const saida = await projetarCicloSdrSeLigado(db as never, {
      tenantId: "org-1",
      contactId: "ct-1",
      propostaReescrita: true,
      proposta: estado.next_action,
      state: estado,
    });
    expect(saida).toEqual(estado);
    expect(chamadas.some((c) => c.text.includes("update demandas"))).toBe(false);
    expect(chamadas.some((c) => c.text.includes("update lead_state"))).toBe(false);
  });

  it("ligado grava o passo vazio e limpa a proposta", async () => {
    const { db, chamadas } = bancoFalso({
      settings: { ciclo_sdr: { ligado: true } },
      demandas: [DEMANDA_VAZIA],
    });
    const saida = await projetarCicloSdrSeLigado(db as never, {
      tenantId: "org-1",
      contactId: "ct-1",
      propostaReescrita: true,
      proposta: estado.next_action,
      state: estado,
    });
    expect(saida.next_action).toBeNull();
    const update = chamadas.find((c) => c.text.includes("update demandas"));
    expect(update?.values).toEqual(["dem-1", "org-1", "Enviar a proposta"]);
    expect(update?.text).toContain("btrim(proximo_passo)");
    expect(update?.text).not.toContain("dono_kind");
  });

  it("ligado não atualiza demanda que já tem passo humano", async () => {
    const { db, chamadas } = bancoFalso({
      settings: { ciclo_sdr: { ligado: true } },
      demandas: [DEMANDA_HUMANA],
    });
    const saida = await projetarCicloSdrSeLigado(db as never, {
      tenantId: "org-1",
      contactId: "ct-1",
      propostaReescrita: true,
      proposta: "Outro passo",
      state: estado,
    });
    expect(saida).toEqual(estado);
    expect(chamadas.some((c) => c.text.includes("update demandas"))).toBe(false);
  });
});
