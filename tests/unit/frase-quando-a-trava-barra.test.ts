import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  deveMandarFraseQuandoATravaBarra,
  fraseQuandoATravaBarra,
} from "@/lib/agent-engine/guardrails/frase-quando-a-trava-barra";

const RAIZ = path.join(__dirname, "../..");

describe("frase quando a trava barra o rascunho", () => {
  it("só sai se nada foi enviado e o veto foi de conteúdo", () => {
    expect(deveMandarFraseQuandoATravaBarra({ enviou: false, vetos: ["promise_semantic"] })).toBe(true);
    expect(deveMandarFraseQuandoATravaBarra({ enviou: false, vetos: ["mass_identical"] })).toBe(true);
    expect(deveMandarFraseQuandoATravaBarra({ enviou: false, vetos: ["promise_out_of_table"] })).toBe(true);
  });

  it("não sai se o rascunho já foi, se não houve trava, ou se o humano assumiu", () => {
    expect(deveMandarFraseQuandoATravaBarra({ enviou: true, vetos: ["promise_semantic"] })).toBe(false);
    expect(deveMandarFraseQuandoATravaBarra({ enviou: false, vetos: [] })).toBe(false);
    expect(deveMandarFraseQuandoATravaBarra({ enviou: false, vetos: ["pacing_wait"] })).toBe(false);
    expect(
      deveMandarFraseQuandoATravaBarra({
        enviou: false,
        vetos: ["promise_semantic", "DENY_HUMAN_ACTIVE"],
      }),
    ).toBe(false);
    expect(
      deveMandarFraseQuandoATravaBarra({ enviou: false, vetos: ["contato_bloqueado"] }),
    ).toBe(false);
    expect(
      deveMandarFraseQuandoATravaBarra({ enviou: false, vetos: ["messaging_window_closed"] }),
    ).toBe(false);
  });

  it("a frase passa o atendimento para a equipe, sem preço nem garantia", () => {
    const frase = fraseQuandoATravaBarra("lead-1");
    expect(frase).toBe("Vou passar sua mensagem para a equipe, que te responde por aqui.");
    expect(frase.toLowerCase()).not.toMatch(/r\$|grátis|gratis|garantia|já continuo|sigo nos detalhes/);
    // A conversa VAI para a equipe depois do veto: a frase diz isso. O envio
    // da espera deixa `casesEnabled` no default (false), então o detector
    // de promessa-de-humano não cala o aviso.
    const envio = readFileSync(
      path.join(RAIZ, "lib/agent-engine/agent/enviar-frase-quando-a-trava-barra.ts"),
      "utf8",
    );
    expect(envio).not.toMatch(/casesEnabled:\s*true/);
  });

  it("o mesmo lead recebe sempre a mesma frase", () => {
    expect(fraseQuandoATravaBarra("abc")).toBe(fraseQuandoATravaBarra("abc"));
  });

  it("o spinning só é desarmado no aviso de escalação e nesta frase", () => {
    const arquivos = [
      "lib/agent-engine/agent/aviso-de-escalacao.ts",
      "lib/agent-engine/agent/enviar-frase-quando-a-trava-barra.ts",
    ];
    for (const arquivo of arquivos) {
      expect(readFileSync(path.join(RAIZ, arquivo), "utf8")).toMatch(/enforceSpinning:\s*false/);
    }
    const turno = readFileSync(
      path.join(RAIZ, "lib/agent-engine/agent/inbound-turn.ts"),
      "utf8",
    );
    expect(turno).toMatch(/deveMandarFraseQuandoATravaBarra/);
    expect(turno).toMatch(/job\.kind === "inbound_turn"|job\.kind === 'inbound_turn'/);
    expect(turno).not.toMatch(/enforceSpinning:\s*false/);
  });
});
