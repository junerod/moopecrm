import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ABERTURA_LIGACAO } from "@/lib/agent-engine/pacing/defaults";
import {
  FRASES_PADRAO_ABERTURA,
  contagemDaHora,
  decidirAbertura,
  lerAbertura,
  pessoaNoComando,
  type FatosDaAbertura,
} from "@/lib/inbox/abertura-ligacao";
import { PASSOS_AJUDA_LIGACAO, TEXTO_AJUDA_LIGACAO } from "@/lib/inbox/ligacao-perdida-ajuda";

const MEIO_DIA = new Date("2026-12-14T15:00:00.000Z");

function fatos(sobre: Partial<FatosDaAbertura> = {}): FatosDaAbertura {
  return {
    ligada: true,
    perdida: true,
    jaEnviou: false,
    humano: false,
    grupo: false,
    bloqueado: false,
    jaConversou: false,
    temEndereco: true,
    temSessao: true,
    agora: MEIO_DIA,
    aberturasNaUltimaHora: 0,
    msDesdeAUltima: null,
    frases: FRASES_PADRAO_ABERTURA,
    semente: "contato-a",
    ...sobre,
  };
}

describe("abertura de ligação perdida", () => {
  it("nasce desligada e não inventa a frase", () => {
    expect(lerAbertura({}).ligada).toBe(false);
    expect(lerAbertura({ ligacoes: { ligada: "true" } }).ligada).toBe(false);
    expect(lerAbertura({ ligacoes: { ligada: true } }).frases).toEqual([...FRASES_PADRAO_ABERTURA]);
    expect(FRASES_PADRAO_ABERTURA).toHaveLength(5);
    for (const frase of FRASES_PADRAO_ABERTURA) {
      expect(frase.toLowerCase()).toMatch(/automático/);
      expect(frase).not.toMatch(/https?:|www\./);
    }
  });

  it("manda uma frase da lista quando a loja ligou e a chamada ficou sem atendimento", () => {
    const d = decidirAbertura(fatos());
    expect(d.enviar).toBe(true);
    if (!d.enviar) return;
    expect(d.texto.startsWith("Boa tarde. ")).toBe(true);
    expect(d.texto.toLowerCase()).toContain("automático");
    expect(FRASES_PADRAO_ABERTURA.some((f) => d.texto.endsWith(f))).toBe(true);
  });

  it("a mesma semente repete a frase; outra semente pode cair em outra", () => {
    const a = decidirAbertura(fatos({ semente: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" }));
    const b = decidirAbertura(fatos({ semente: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" }));
    expect(a).toEqual(b);
    const vistas = new Set(
      ["contato-1", "contato-2", "contato-3", "contato-4", "contato-5", "contato-9"].map((semente) => {
        const d = decidirAbertura(fatos({ semente }));
        return d.enviar ? d.texto : "";
      }),
    );
    expect(vistas.size).toBeGreaterThan(1);
  });

  it("não manda em chamada atendida, número já aberto, humano, conversa antiga, noite, teto ou intervalo", () => {
    expect(decidirAbertura(fatos({ perdida: false })).enviar).toBe(false);
    expect(decidirAbertura(fatos({ ligada: false }))).toMatchObject({ motivo: "desligado" });
    expect(decidirAbertura(fatos({ jaEnviou: true }))).toMatchObject({ motivo: "ja_enviou" });
    expect(decidirAbertura(fatos({ humano: true }))).toMatchObject({ motivo: "humano" });
    expect(decidirAbertura(fatos({ jaConversou: true }))).toMatchObject({ motivo: "ja_conversou" });
    expect(decidirAbertura(fatos({ grupo: true }))).toMatchObject({ motivo: "grupo" });
    expect(decidirAbertura(fatos({ bloqueado: true }))).toMatchObject({ motivo: "bloqueado" });
    expect(decidirAbertura(fatos({ agora: new Date("2026-12-14T02:00:00.000Z") }))).toMatchObject({
      motivo: "fora_da_janela",
    });
    expect(decidirAbertura(fatos({ aberturasNaUltimaHora: ABERTURA_LIGACAO.tetoPorHora }))).toMatchObject({
      motivo: "teto",
    });
    expect(
      decidirAbertura(fatos({ msDesdeAUltima: ABERTURA_LIGACAO.intervaloMinimoMs - 1 })),
    ).toMatchObject({ motivo: "intervalo" });
  });

  it("domingo dentro da janela entra; a frase da loja se apresenta como automático", () => {
    const domingo = decidirAbertura(fatos({ agora: new Date("2026-12-13T15:00:00.000Z") }));
    expect(domingo.enviar).toBe(true);
    const loja = decidirAbertura(fatos({ frases: ["Pode me dizer o que precisa?"] }));
    expect(loja.enviar).toBe(true);
    if (loja.enviar) expect(loja.texto).toContain("Atendimento automático.");
    const link = decidirAbertura(fatos({ frases: ["veja https://exemplo.test"] }));
    expect(link.enviar).toBe(true);
    if (link.enviar) expect(link.texto).not.toMatch(/https?:/);
  });

  it("silêncio de humano e contagem furada seguram o envio", () => {
    expect(
      pessoaNoComando({
        silenciadoAte: "infinity",
        atribuidoAUsuario: null,
        forcarHumano: false,
        agora: MEIO_DIA,
      }),
    ).toBe(true);
    expect(
      pessoaNoComando({
        silenciadoAte: "2020-01-01T00:00:00.000Z",
        atribuidoAUsuario: null,
        forcarHumano: false,
        agora: MEIO_DIA,
      }),
    ).toBe(false);
    expect(contagemDaHora(true, [], MEIO_DIA)).toBeNull();
    expect(contagemDaHora(false, [], MEIO_DIA)).toEqual({ aberturas: 0, msDesde: null });
  });

  it("o envio não passa pelo atendente e a ajuda descreve a trava", () => {
    const envio = readFileSync("lib/inbox/enviar-abertura-ligacao.ts", "utf8");
    expect(envio).toContain('sent_via: "automation"');
    expect(envio).not.toMatch(/assumirPeloEnvioHumano|startTyping|sendSeen|generateText/);
    const ingest = readFileSync("lib/waha/ingest.ts", "utf8");
    expect(ingest).toContain("tentarAberturaDeLigacao");
    expect(ingest).toContain("if (!ligacaoPerdidaEm(meta)) return");
    const ajuda = [TEXTO_AJUDA_LIGACAO, ...PASSOS_AJUDA_LIGACAO].join("\n");
    expect(ajuda).toMatch(/uma frase por número/i);
    expect(ajuda).toMatch(/atendimento automático/i);
    expect(ajuda).toMatch(/interruptor/);
    expect(ajuda).toMatch(/não fica guardada para a manhã/);
    expect(ajuda).toContain(String(ABERTURA_LIGACAO.tetoPorHora));
    expect(ajuda).toMatch(/nunca vai bloquear o número/);
    expect(ajuda).not.toMatch(/deskcomm|estéfanie|estefanie|cloe/i);
  });
});
