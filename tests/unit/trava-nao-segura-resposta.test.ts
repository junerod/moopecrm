import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  TRAVAS_QUE_NAO_SEGURAM_A_RESPOSTA,
  travaNaoSeguraAResposta,
} from "@/lib/agent-engine/guardrails/trava-nao-segura-resposta";

const RAIZ = path.join(__dirname, "../..");

describe("trava de conteúdo não segura a resposta", () => {
  it("promessa semântica e texto repetido liberam o rascunho; preço e trava dura continuam", () => {
    for (const code of TRAVAS_QUE_NAO_SEGURAM_A_RESPOSTA) {
      expect(travaNaoSeguraAResposta(code)).toBe(true);
    }
    expect(travaNaoSeguraAResposta("promise_out_of_table")).toBe(false);
    expect(travaNaoSeguraAResposta("DENY_HUMAN_ACTIVE")).toBe(false);
    expect(travaNaoSeguraAResposta("contato_bloqueado")).toBe(false);
    expect(travaNaoSeguraAResposta("messaging_window_closed")).toBe(false);
    expect(travaNaoSeguraAResposta("lgpd_anonymized")).toBe(false);
  });

  it("o send_message manda o rascunho na segunda passagem e não envia frase substituta", () => {
    const turno = readFileSync(path.join(RAIZ, "lib/agent-engine/agent/inbound-turn.ts"), "utf8");
    const inicio = turno.indexOf("send_message: tool({");
    const fim = turno.indexOf("update_lead_state: tool({", inicio);
    const corpo = turno.slice(inicio, fim);
    expect(corpo).toMatch(/travaNaoSeguraAResposta\(chain\.code\)/);
    expect(corpo).toMatch(/classifyPromiseSemantic:\s*undefined/);
    expect(corpo).toMatch(/enforceSpinning:\s*false/);
    expect(turno).not.toMatch(/enviarFraseQuandoATravaBarra|deveMandarFraseQuandoATravaBarra/);
    expect(turno).toMatch(/rascunho enviado no fim do turno/);
    expect(turno).toMatch(/seguindo o prompt publicado/);
  });
});
