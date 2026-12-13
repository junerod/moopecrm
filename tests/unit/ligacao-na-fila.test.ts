import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

import {
  CHAVE_LIGACAO_PERDIDA,
  fraseDaLigacao,
  idExternoDaLigacao,
  metadataDepoisDaLigacao,
} from "@/lib/waha/ligacao";

describe("ligação de WhatsApp vira conversa, sem resposta", () => {
  it("diz o que aconteceu e não manda texto para o cliente", () => {
    expect(fraseDaLigacao("call.received", false)).toBe(
      "Ligação de voz. A pessoa chamou neste WhatsApp.",
    );
    expect(fraseDaLigacao("call.received", true)).toBe(
      "Ligação de vídeo. A pessoa chamou neste WhatsApp.",
    );
    expect(fraseDaLigacao("call.accepted", false)).toBe("Ligação de voz atendida no celular.");
    expect(fraseDaLigacao("call.rejected", false)).toBe("Ligação de voz encerrada.");
    expect(fraseDaLigacao("message.any", false)).toBeNull();
  });

  it("cada fase da mesma chamada é uma linha, sem repetir", () => {
    const id = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    expect(idExternoDaLigacao("call.received", id)).not.toBe(
      idExternoDaLigacao("call.rejected", id),
    );
  });

  it("o canal assina a chamada e a ingestão não acorda a IA", () => {
    const ingest = readFileSync("lib/waha/ingest.ts", "utf8");
    expect(ingest).toContain('eventType === "call.received"');
    expect(ingest).toContain("historico: true");
    expect(ingest).not.toMatch(/handleLigacao[\s\S]{0,800}aplicarEfeitosPosEntrada/);
    for (const arquivo of ["docker-compose.prod.yml", "docker-compose.yml"]) {
      const linha = readFileSync(arquivo, "utf8")
        .split("\n")
        .find((l) => l.includes("WHATSAPP_HOOK_EVENTS")) ?? "";
      expect(linha, arquivo).toContain("call.received");
      expect(linha, arquivo).toContain("call.accepted");
      expect(linha, arquivo).toContain("call.rejected");
    }
  });

  it("encerrada sem atendimento entra na lista; atender ou responder tira", () => {
    const em = "2026-12-13T15:00:00.000Z";
    const tocando = metadataDepoisDaLigacao({}, "call.received", "A", em);
    expect(tocando[CHAVE_LIGACAO_PERDIDA]).toBeUndefined();

    const perdida = metadataDepoisDaLigacao(tocando, "call.rejected", "A", em);
    expect(perdida[CHAVE_LIGACAO_PERDIDA]).toBe(em);

    const atendida = metadataDepoisDaLigacao(perdida, "call.accepted", "A", em);
    expect(atendida[CHAVE_LIGACAO_PERDIDA]).toBeUndefined();

    const desligou = metadataDepoisDaLigacao(atendida, "call.rejected", "A", em);
    expect(desligou[CHAVE_LIGACAO_PERDIDA]).toBeUndefined();

    const outra = metadataDepoisDaLigacao(atendida, "call.rejected", "B", em);
    expect(outra[CHAVE_LIGACAO_PERDIDA]).toBe(em);

    const sql = readFileSync(
      "supabase/migrations/20261213120000_0223_ligacao_perdida_na_caixa.sql",
      "utf8",
    );
    expect(sql).toContain(`- '${CHAVE_LIGACAO_PERDIDA}'`);
    expect(sql).not.toMatch(/insert into public\.messages/i);
  });
});
