import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { destinatariosDaCopia, textoDaCopia } from "@/lib/assessor/config";

const RAIZ = process.cwd();

describe("cópia de cada mensagem para o Meu Assessor", () => {
  it("só copia para quem ligou o acompanhamento", () => {
    expect(
      destinatariosDaCopia([
        {
          id: "a",
          name: "Ana",
          phone: "61911112222",
          leadEnabled: true,
          replyEnabled: true,
          copyEnabled: false,
        },
        {
          id: "b",
          name: "June",
          phone: "61996715985",
          leadEnabled: false,
          replyEnabled: false,
          copyEnabled: true,
        },
      ]),
    ).toEqual(["61996715985"]);
  });

  it("o texto da cópia distingue cliente, IA, equipe e celular", () => {
    expect(
      textoDaCopia({
        organization: "Absoluta",
        nome: "Maria",
        fone: "2499",
        lado: "cliente",
        texto: "Qual o valor?",
      }),
    ).toContain("Cliente escreveu");
    expect(
      textoDaCopia({
        organization: "Absoluta",
        nome: "Maria",
        fone: "2499",
        lado: "equipe",
        texto: "Já te passo.",
      }),
    ).toContain("Equipe respondeu");
    expect(
      textoDaCopia({
        organization: "Absoluta",
        nome: "Maria",
        fone: "2499",
        lado: "celular",
        texto: "Ok",
      }),
    ).toContain("Resposta pelo celular");
  });

  it("o envio, a entrada e o celular chamam a cópia", () => {
    const handler = readFileSync(join(RAIZ, "app/api/v1/messages/_handler.ts"), "utf8");
    const entrada = readFileSync(join(RAIZ, "lib/channels/pos-entrada.ts"), "utf8");
    const ingest = readFileSync(join(RAIZ, "lib/waha/ingest.ts"), "utf8");
    const avisar = readFileSync(join(RAIZ, "lib/assessor/avisar.ts"), "utf8");
    expect(handler).toContain("avisarAssessorCopiaDaMensagem(createAdminClient()");
    expect(handler).toContain('message.status === "sent"');
    expect(entrada).toContain("await avisarAssessorCopiaDaMensagem(admin");
    expect(ingest).toContain("await avisarAssessorCopiaDaMensagem(admin");
    expect(ingest).toContain('lado: "celular"');
    expect(avisar).toContain('notice: "copy"');
    expect(avisar).toContain("event_id: entrada.messageId");
  });
});
