import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  desmentirRessalvaDeAprovacao,
  renderSemanticPromiseVeto,
} from "@/lib/agent-engine/guardrails/promise/semantic";

const RAIZ = process.cwd();

describe("ressalva da ficha não é promessa", () => {
  it("a frase medida em 20/12 deixa de barrar", () => {
    const texto =
      "O Gol fica R$ 189 a diária. A reserva só fica garantida depois que a equipe aprovar a ficha.";
    const r = desmentirRessalvaDeAprovacao(texto, {
      isPromise: true,
      suspectPhrase: "A reserva só fica garantida depois que a equipe aprovar a ficha",
    });
    expect(r).toEqual({ isPromise: false, suspectPhrase: null });
  });

  it("garantia de verdade continua sendo promessa", () => {
    const r = desmentirRessalvaDeAprovacao("Garanto a entrega amanhã.", {
      isPromise: true,
      suspectPhrase: "Garanto a entrega amanhã",
    });
    expect(r.isPromise).toBe(true);
  });

  it("o veto devolve o trecho e pede para reescrever só ele", () => {
    const msg = renderSemanticPromiseVeto("entrego amanhã");
    expect(msg).toMatch(/frase suspeita: "entrego amanhã"/);
    expect(msg).toMatch(/reescreva SOMENTE esse trecho/);
  });

  it("a tela lê o mesmo padrão do worker: ausência = ligada", () => {
    const rota = readFileSync(path.join(RAIZ, "app/api/v1/ai/guardrail-layers/route.ts"), "utf8");
    expect(rota).toMatch(/PROMISE_SEMANTIC_ENABLED !== "false"/);
    expect(rota).not.toMatch(/PROMISE_SEMANTIC_ENABLED === "true"/);
  });
});
