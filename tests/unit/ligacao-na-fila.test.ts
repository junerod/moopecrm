import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

import { fraseDaLigacao, idExternoDaLigacao } from "@/lib/waha/ligacao";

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
});
