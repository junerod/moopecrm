import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  PASSOS_AJUDA_LIGACAO,
  TEXTO_AJUDA_LIGACAO,
  rascunhoDeLigacao,
  saudacaoPeloHorario,
} from "@/lib/inbox/ligacao-perdida-ajuda";

describe("rascunho de ligação perdida", () => {
  it("segue o relógio de Brasília e não manda link", () => {
    expect(saudacaoPeloHorario(4)).toBe("Boa noite");
    expect(saudacaoPeloHorario(5)).toBe("Bom dia");
    expect(saudacaoPeloHorario(11)).toBe("Bom dia");
    expect(saudacaoPeloHorario(12)).toBe("Boa tarde");
    expect(saudacaoPeloHorario(17)).toBe("Boa tarde");
    expect(saudacaoPeloHorario(18)).toBe("Boa noite");

    const manha = rascunhoDeLigacao(new Date("2026-12-13T11:00:00.000Z"));
    const tarde = rascunhoDeLigacao(new Date("2026-12-13T15:30:00.000Z"));
    const noite = rascunhoDeLigacao(new Date("2026-12-13T21:30:00.000Z"));
    expect(manha).toBe("Bom dia. Em que posso ajudar?");
    expect(tarde).toBe("Boa tarde. Em que posso ajudar?");
    expect(noite).toBe("Boa noite. Em que posso ajudar?");
    expect(manha).not.toMatch(/https?:|www\./);
  });

  it("a ajuda diz que nada sai sozinho e que uma frase humana espera resposta", () => {
    const texto = [TEXTO_AJUDA_LIGACAO, ...PASSOS_AJUDA_LIGACAO].join("\n");
    expect(texto).toMatch(/não manda mensagem nenhuma sozinho/);
    expect(texto).toMatch(/Não envia/);
    expect(texto).toMatch(/espera a pessoa responder/);
    expect(texto).toMatch(/não é um disparo/i);
    expect(texto).toMatch(/Cinco saudações parecidas não resolvem/);
    expect(texto).toMatch(/digitando/);
  });

  it("a ligação e o rascunho não chamam envio", () => {
    const ingest = readFileSync("lib/waha/ingest.ts", "utf8");
    expect(ingest).not.toContain("rascunhoDeLigacao");
    const aviso = readFileSync("components/inbox/AvisoLigacaoPerdida.tsx", "utf8");
    expect(aviso).toContain("Colocar no campo");
    expect(aviso).not.toMatch(/apiClient|sendMessage|fetch\(/);
  });
});
