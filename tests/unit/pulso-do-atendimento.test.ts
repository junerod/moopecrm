import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { textoDoAvisoAssistenteMudo } from "@/lib/assessor/avisar";
import {
  ESPERA_MINIMA_MS,
  lerPulsoDoAtendimento,
  type FatosDoPulso,
} from "@/lib/ai/pulso-do-atendimento";

const AGORA = Date.parse("2026-12-09T22:00:00.000Z");

function fatos(parcial: Partial<FatosDoPulso>): FatosDoPulso {
  return {
    temCanal: true,
    temCanalNoAr: true,
    ultimaAoVivo: "2026-12-09T17:51:00.000Z",
    ultimoTurno: "2026-12-09T17:51:13.000Z",
    semTurno: 0,
    historicoSemTurno: 0,
    esperaMs: 0,
    ...parcial,
  };
}

describe("pulso do atendimento", () => {
  it("histórico na fila, sem turno, é mudo — e não uma falha de execução", () => {
    const pulso = lerPulsoDoAtendimento(
      fatos({ semTurno: 26, historicoSemTurno: 26, esperaMs: ESPERA_MINIMA_MS }),
      AGORA,
    );
    expect(pulso.estado).toBe("mudo");
    expect(pulso.titulo).toMatch(/não foi chamado/);
    expect(pulso.detalhe).toMatch(/histórico/);
  });

  it("mensagem de dois minutos ainda no debounce não vira pane", () => {
    const pulso = lerPulsoDoAtendimento(
      fatos({ semTurno: 2, historicoSemTurno: 0, esperaMs: 2 * 60 * 1000 }),
      AGORA,
    );
    expect(pulso.estado).not.toBe("mudo");
  });

  it("turno recente e fila vazia é atendimento normal", () => {
    const pulso = lerPulsoDoAtendimento(
      fatos({ ultimoTurno: new Date(AGORA - 5 * 60 * 1000).toISOString() }),
      AGORA,
    );
    expect(pulso.estado).toBe("atendendo");
  });

  it("ninguém escreveu não é falha", () => {
    const pulso = lerPulsoDoAtendimento(fatos({}), AGORA);
    expect(pulso.estado).toBe("em_espera");
    expect(pulso.detalhe).toMatch(/Não é uma falha/);
  });

  it("sem sessão no ar, a frase é a conexão — não a inteligência", () => {
    const pulso = lerPulsoDoAtendimento(fatos({ temCanalNoAr: false }), AGORA);
    expect(pulso.estado).toBe("canal_fora");
    expect(pulso.oQueFazer).toMatch(/Conexões/);
  });
});

describe("aviso do assessor quando o assistente fica mudo", () => {
  it("diz que o WhatsApp pode seguir conectado e aponta a aba Agora", () => {
    const texto = textoDoAvisoAssistenteMudo({ organization: "Locadora", semTurno: 12 });
    expect(texto).toMatch(/não foi chamado/);
    expect(texto).toMatch(/Locadora/);
    expect(texto).toMatch(/aba Agora/);
    expect(texto).toMatch(/turno da inteligência não abriu/);
    expect(texto).not.toMatch(/aviso da mensagem não chegou/);
    expect(texto).not.toMatch(/ENOTFOUND|host\.docker/);
  });
});

describe("o vigia pergunta o silêncio, não só o status", () => {
  it("o cron de saúde chama o vigia do assistente mudo", () => {
    const cron = readFileSync(
      path.join(__dirname, "../../app/api/v1/cron/channel-health/route.ts"),
      "utf8",
    );
    expect(cron).toMatch(/await vigiarSilencioDoAssistente\(/);
  });

  it("não conta mensagem de conversa em que o automático está pausado", () => {
    const pulso = readFileSync(path.join(__dirname, "../../lib/ai/carregar-pulso.ts"), "utf8");
    expect(pulso).toMatch(/decidirAPartirDosFatos/);
    expect(pulso).toMatch(/inboundSemTurnoQuePedemAssistente/);
  });
});
