/**
 * A janela de atendimento que a tela oferecia e nenhum leitor vivo consultava.
 *
 * O agente desta instalação tinha `08:00–18:00, seg–sex` gravado na versão
 * publicada e respondeu 21:55 de uma terça — porque o único leitor do campo era
 * o dispatcher legado, hoje NO-OP. Estes testes fixam as duas metades do
 * conserto: ler a janela sem nunca virar mordaça, e adiar (não descartar) o
 * turno para a próxima abertura.
 */
import { describe, expect, it } from "vitest";

import { versionCreateSchema } from "@/lib/ai/agents/validation";
import {
  janelaEfetiva,
  lerJanelaDeAtendimento,
  msAteAJanelaAbrir,
  type JanelaDeAtendimento,
} from "@/lib/agent-engine/agent/janela-de-atendimento";

const COMERCIAL: JanelaDeAtendimento = {
  timezone: "America/Sao_Paulo",
  start: "08:00",
  end: "18:00",
  weekdays: [1, 2, 3, 4, 5],
};

const triggerCom = (bh: unknown) => ({ events: ["message"], filters: { business_hours: bh } });

/** Terça-feira 2026-08-18, no fuso de São Paulo (UTC-3). */
const terca = (hhmm: string) => new Date(`2026-08-18T${hhmm}:00-03:00`);

describe("janelaEfetiva", () => {
  it("sem versão publicada, a grade do assistente vale", () => {
    const janela = janelaEfetiva(null, {
      grade_horario: { timezone: "America/Sao_Paulo", start: "18:00", end: "08:00", weekdays: [1, 2, 3, 4, 5] },
    });
    expect(janela?.start).toBe("18:00");
    expect(janela?.end).toBe("08:00");
  });

  it("a versão publicada vence a grade guardada no assistente", () => {
    const janela = janelaEfetiva(
      { filters: { business_hours: COMERCIAL } },
      { grade_horario: { timezone: "America/Sao_Paulo", start: "18:00", end: "08:00", weekdays: [1] } },
    );
    expect(janela).toEqual(COMERCIAL);
  });

  it("as duas ausentes = atende a qualquer hora", () => {
    expect(janelaEfetiva(null, {})).toBeNull();
    expect(janelaEfetiva(null, { grade_horario: null })).toBeNull();
  });
});

describe("lerJanelaDeAtendimento", () => {
  it("lê a janela declarada na versão publicada", () => {
    expect(lerJanelaDeAtendimento(triggerCom(COMERCIAL))).toEqual(COMERCIAL);
  });

  it("sem business_hours é sem janela (atende sempre)", () => {
    expect(lerJanelaDeAtendimento(triggerCom(null))).toBeNull();
    expect(lerJanelaDeAtendimento({ events: ["message"] })).toBeNull();
    expect(lerJanelaDeAtendimento(null)).toBeNull();
  });

  it("FALHA ABERTA em config quebrada — nunca vira mordaça", () => {
    const quebradas: unknown[] = [
      { ...COMERCIAL, timezone: "Marte/Olympus" }, // fuso que o ambiente não conhece
      { ...COMERCIAL, start: "8h" }, // hora fora do formato
      { ...COMERCIAL, weekdays: [] }, // nenhum dia
      { ...COMERCIAL, weekdays: [9, -1] }, // dias fora de 0–6
      { ...COMERCIAL, start: "18:00", end: "18:00" }, // duração zero continua sem janela
    ];
    for (const bh of quebradas) {
      expect(lerJanelaDeAtendimento(triggerCom(bh))).toBeNull();
    }
  });
});

describe("msAteAJanelaAbrir", () => {
  it("dentro da janela devolve null (o turno segue)", () => {
    expect(msAteAJanelaAbrir(COMERCIAL, terca("09:30"))).toBeNull();
    expect(msAteAJanelaAbrir(COMERCIAL, terca("08:00"))).toBeNull(); // borda de abertura
  });

  it("depois do fechamento espera até a manhã seguinte", () => {
    // 21:55 de terça — o horário real do defeito. Abre 08:00 de quarta: 10h05.
    expect(msAteAJanelaAbrir(COMERCIAL, terca("21:55"))).toBe((10 * 60 + 5) * 60_000);
  });

  it("antes da abertura espera só até as 08:00 do mesmo dia", () => {
    expect(msAteAJanelaAbrir(COMERCIAL, terca("06:30"))).toBe(90 * 60_000);
  });

  it("18:00 em ponto já está fechado (o fim é exclusivo)", () => {
    expect(msAteAJanelaAbrir(COMERCIAL, terca("18:00"))).toBe((14 * 60) * 60_000);
  });

  it("sexta à noite pula o fim de semana e cai na segunda", () => {
    const sextaTarde = new Date("2026-08-21T19:00:00-03:00");
    // 19h sexta → 08h segunda = 61h.
    expect(msAteAJanelaAbrir(COMERCIAL, sextaTarde)).toBe(61 * 60 * 60_000);
  });

  it("o fuso da janela é o que vale, não o do servidor", () => {
    // 23:00 UTC de terça = 20:00 em São Paulo → fechado, abre 08:00 de quarta (12h).
    expect(msAteAJanelaAbrir(COMERCIAL, new Date("2026-08-18T23:00:00Z"))).toBe(12 * 60 * 60_000);
  });
});

const NOITE: JanelaDeAtendimento = {
  timezone: "America/Sao_Paulo",
  start: "18:00",
  end: "08:00",
  weekdays: [1, 2, 3, 4, 5],
};

describe("faixa que atravessa a meia-noite", () => {
  it("18:00–08:00 é janela, não mordaça", () => {
    expect(lerJanelaDeAtendimento(triggerCom(NOITE))).toEqual(NOITE);
  });

  it("às 19h está aberto e às 07h do dia seguinte ainda está", () => {
    expect(msAteAJanelaAbrir(NOITE, terca("19:00"))).toBeNull();
    expect(msAteAJanelaAbrir(NOITE, new Date("2026-08-19T07:00:00-03:00"))).toBeNull();
  });

  it("às 12h espera a abertura das 18h", () => {
    expect(msAteAJanelaAbrir(NOITE, terca("12:00"))).toBe(6 * 60 * 60_000);
  });

  it("às 10h a madrugada já acabou e a próxima abertura é às 18h", () => {
    expect(msAteAJanelaAbrir(NOITE, new Date("2026-08-19T10:00:00-03:00"))).toBe(8 * 60 * 60_000);
  });
});

const GRADE: JanelaDeAtendimento = {
  timezone: "America/Sao_Paulo",
  start: "18:00",
  end: "08:00",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  dias: {
    1: { inicio: "18:00", fim: "08:00" },
    2: { inicio: "18:00", fim: "08:00" },
    3: { inicio: "18:00", fim: "08:00" },
    4: { inicio: "18:00", fim: "08:00" },
    5: { inicio: "18:00", fim: "08:00" },
    6: { inicio: "00:00", fim: "23:59", diaInteiro: true },
    0: { inicio: "00:00", fim: "23:59", diaInteiro: true },
  },
};

describe("grade por dia", () => {
  it("sábado o dia inteiro está aberto, e a madrugada de segunda não herda o domingo", () => {
    expect(msAteAJanelaAbrir(GRADE, new Date("2026-08-22T10:00:00-03:00"))).toBeNull();
    // Segunda 07:00: o domingo inteiro acabou à meia-noite. A segunda abre às 18h.
    expect(msAteAJanelaAbrir(GRADE, new Date("2026-08-24T07:00:00-03:00"))).toBe(11 * 60 * 60_000);
  });

  it("feriado sem o campo continua sendo o dia da semana", () => {
    // 21/04/2026, Tiradentes, terça. A janela comercial antiga não conhece feriado.
    expect(msAteAJanelaAbrir(COMERCIAL, new Date("2026-04-21T10:00:00-03:00"))).toBeNull();
  });

  it("feriado fechado espera o próximo dia aberto e não deixa a madrugada anterior vazar", () => {
    const fechado = { ...COMERCIAL, feriados: "fechar" as const };
    // 10h de Tiradentes → 08h de quarta = 22h.
    expect(msAteAJanelaAbrir(fechado, new Date("2026-04-21T10:00:00-03:00"))).toBe(22 * 60 * 60_000);
    // Sexta-feira Santa 03/04/2026. A faixa 18:00–08:00 não vaza para sábado 07:00.
    // A próxima abertura é segunda 18:00 = 59h.
    const sextaNoite = { ...NOITE, feriados: "fechar" as const };
    expect(msAteAJanelaAbrir(sextaNoite, new Date("2026-04-04T07:00:00-03:00"))).toBe(59 * 60 * 60_000);
    // Numa sexta comum a madrugada de sábado continua aberta.
    expect(msAteAJanelaAbrir(NOITE, new Date("2026-08-22T07:00:00-03:00"))).toBeNull();
  });

  it("a grade chega inteira no que a tela grava", () => {
    const gravado = versionCreateSchema.parse({
      system_prompt: "atende só na grade publicada",
      provider: "openai",
      model: "gpt-4o",
      credential_id: null,
      channel_session_id: "00000000-0000-4000-8000-000000000001",
      trigger_config: triggerCom({
        ...NOITE,
        feriados: "fechar",
        dias: { 1: { inicio: "18:00", fim: "08:00" }, 6: { inicio: "00:00", fim: "23:59", diaInteiro: true } },
      }),
    });
    expect(gravado.trigger_config?.filters.business_hours).toMatchObject({
      feriados: "fechar",
      dias: {
        1: { inicio: "18:00", fim: "08:00" },
        6: { inicio: "00:00", fim: "23:59", diaInteiro: true },
      },
    });
  });
});
