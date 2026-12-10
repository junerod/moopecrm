import { describe, expect, it } from "vitest";

import { duracaoHumana } from "@/lib/tempo/duracao-humana";
import {
  decidirDono,
  EXPEDIENTE_PADRAO,
  escolherModeloBarato,
  fichaDoCompromisso,
  gravarConfigDaSecretaria,
  lerConfigDaSecretaria,
  lerExpedienteDoTrigger,
  MODELO_DA_SECRETARIA,
  msAteASecretariaPoderFalar,
  PROMPT_DA_SECRETARIA,
  resumoDuasLinhas,
  secretariaPodeFalar,
} from "@/lib/escritorio/secretaria";

const expediente = EXPEDIENTE_PADRAO;
const nuncaFeriado = () => false;
const sempreFeriado = () => true;

describe("duração em linguagem de gente", () => {
  it("sobe de minuto para hora, dia e mês", () => {
    expect(duracaoHumana(40)).toBe("menos de 1 min");
    expect(duracaoHumana(120)).toBe("2 min");
    expect(duracaoHumana(3600)).toBe("1 hora");
    expect(duracaoHumana(111_549)).toBe("1 dia e 7 horas");
    expect(duracaoHumana(6_720_197)).toBe("2 meses e 17 dias");
    expect(duracaoHumana(null)).toBe("—");
  });
});

describe("secretaria fora do expediente", () => {
  it("cala no meio do expediente e fala à noite, no fim de semana e no feriado", () => {
    const quintaDeManha = new Date("2026-12-10T13:00:00.000Z");
    const quintaDeNoite = new Date("2026-12-10T22:00:00.000Z");
    const sabado = new Date("2026-12-12T13:00:00.000Z");
    expect(secretariaPodeFalar(quintaDeManha, expediente, nuncaFeriado)).toBe(false);
    expect(secretariaPodeFalar(quintaDeNoite, expediente, nuncaFeriado)).toBe(true);
    expect(secretariaPodeFalar(sabado, expediente, nuncaFeriado)).toBe(true);
    expect(secretariaPodeFalar(quintaDeManha, expediente, sempreFeriado)).toBe(true);
  });

  it("espera o fim do expediente, e não a manhã seguinte", () => {
    const espera = msAteASecretariaPoderFalar(
      expediente,
      new Date("2026-12-10T13:00:00.000Z"),
      nuncaFeriado,
    );
    expect(espera).toBe(8 * 60 * 60_000);
    expect(
      msAteASecretariaPoderFalar(expediente, new Date("2026-12-10T22:00:00.000Z"), nuncaFeriado),
    ).toBeNull();
  });

  it("lê o flag do agente e ignora janela torta", () => {
    expect(lerExpedienteDoTrigger({ filters: { secretaria_fora_do_expediente: true } })?.start).toBe(
      "08:00",
    );
    expect(lerExpedienteDoTrigger({ filters: { business_hours: { start: "08:00" } } })).toBeNull();
    expect(
      lerExpedienteDoTrigger({
        filters: { secretaria_fora_do_expediente: { start: "18:00", end: "08:00", weekdays: [1] } },
      }),
    ).toBeNull();
  });
});

describe("cidade, advogado e secretaria", () => {
  const goiania = "11111111-1111-4111-8111-111111111111";
  const secretaria = "22222222-2222-4222-8222-222222222222";

  it("manda para o advogado da cidade", () => {
    const d = decidirDono("goiania", [{ nome: "Goiânia", advogadoUserId: goiania }], secretaria);
    expect(d).toMatchObject({ ok: true, destino: "advogado", ownerUserId: goiania, cidade: "Goiânia" });
  });

  it("sem advogado na cidade, a secretaria distribui", () => {
    const d = decidirDono("Anápolis", [{ nome: "Anápolis", advogadoUserId: null }], secretaria);
    expect(d).toMatchObject({ ok: true, destino: "secretaria", ownerUserId: secretaria });
  });

  it("cidade fora da lista volta para a pessoa escolher", () => {
    const d = decidirDono("Rio", [{ nome: "Goiânia", advogadoUserId: goiania }], secretaria);
    expect(d).toMatchObject({ ok: false, motivo: "cidade_desconhecida", cidades: ["Goiânia"] });
  });

  it("sem mapa publicado, a secretaria recebe qualquer cidade", () => {
    const d = decidirDono("Caldas Novas", [], secretaria);
    expect(d).toMatchObject({ ok: true, destino: "secretaria", cidade: "Caldas Novas" });
  });

  it("sem ninguém para receber, não marca", () => {
    expect(decidirDono("Goiânia", [], null).ok).toBe(false);
  });
});

describe("ficha e modelo", () => {
  it("resume o assunto em duas linhas e guarda o recado", () => {
    const longo = "A pessoa quer falar sobre um contrato de aluguel que venceu e a outra parte não desocupou o imóvel no prazo combinado no ano passado.";
    expect(resumoDuasLinhas(longo).split("\n")).toHaveLength(2);
    const ficha = fichaDoCompromisso({
      cidade: "Goiânia",
      destino: "secretaria",
      telefone: "+5562999990000",
      documento: null,
      tipo: "Consulta inicial",
      assunto: longo,
    });
    expect(ficha).toContain("Presencial");
    expect(ficha).toContain("secretaria distribui");
    expect(ficha).toContain("Documento: não informado");
    expect(ficha).not.toContain("parecer");
  });

  it("escolhe o modelo leve que ainda usa ferramenta", () => {
    expect(
      escolherModeloBarato([
        { model_id: "anthropic/claude-sonnet-4-6", supports_tools: true },
        { model_id: MODELO_DA_SECRETARIA, supports_tools: true },
      ]),
    ).toBe(MODELO_DA_SECRETARIA);
    expect(escolherModeloBarato([{ model_id: MODELO_DA_SECRETARIA, supports_tools: false }])).toBeNull();
  });

  it("grava a configuração sem apagar o resto das settings", () => {
    const settings = gravarConfigDaSecretaria(
      { llm: { provider: "anthropic" } },
      {
        agenteLigado: true,
        expediente: EXPEDIENTE_PADRAO,
        cidades: [{ nome: "Goiânia", advogadoUserId: null }],
        secretariaUserId: "22222222-2222-4222-8222-222222222222",
      },
    );
    expect(settings.llm).toEqual({ provider: "anthropic" });
    expect(lerConfigDaSecretaria(settings).agenteLigado).toBe(true);
    expect(lerConfigDaSecretaria(settings).cidades[0]?.nome).toBe("Goiânia");
    expect(lerConfigDaSecretaria({}).agenteLigado).toBe(false);
  });

  it("o prompt não deixa a secretaria atuar como advogada", () => {
    expect(PROMPT_DA_SECRETARIA).toMatch(/Não é advogada/);
    expect(PROMPT_DA_SECRETARIA).toMatch(/presencial/i);
    expect(PROMPT_DA_SECRETARIA).toMatch(/cidade/i);
    expect(PROMPT_DA_SECRETARIA).toMatch(/CPF ou CNPJ/);
  });
});
