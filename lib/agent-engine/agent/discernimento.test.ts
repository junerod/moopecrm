import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { BLOCO_DE_DISCERNIMENTO, comDiscernimento } from "./discernimento";

const RAIZ = process.cwd();

describe("comDiscernimento", () => {
  it("anexa o bloco ao prompt publicado", () => {
    const out = comDiscernimento("Você é a Cloe.");
    expect(out.startsWith("Você é a Cloe.")).toBe(true);
    expect(out.endsWith(BLOCO_DE_DISCERNIMENTO)).toBe(true);
  });

  it("prompt vazio ainda recebe a regra", () => {
    expect(comDiscernimento("")).toBe(BLOCO_DE_DISCERNIMENTO);
    expect(comDiscernimento("   ")).toBe(BLOCO_DE_DISCERNIMENTO);
  });

  it("não duplica se o bloco já está no system", () => {
    const once = comDiscernimento("P");
    expect(comDiscernimento(once)).toBe(once);
  });

  it("cobre os desvios medidos: risada, assunto fora, frase mista, passo aí", () => {
    expect(BLOCO_DE_DISCERNIMENTO).toContain("kkk");
    expect(BLOCO_DE_DISCERNIMENTO).toContain("não é o atendimento daqui");
    expect(BLOCO_DE_DISCERNIMENTO).toContain("comentário solto");
    expect(BLOCO_DE_DISCERNIMENTO).toContain("Passo aí se der");
    expect(BLOCO_DE_DISCERNIMENTO).toContain("veículo de carga");
  });
});

describe("os três caminhos de modelo leem o mesmo bloco", () => {
  it("worker, dry-run e o worker legado anexam comDiscernimento", () => {
    const arquivos = [
      "lib/agent-engine/agent/inbound-turn.ts",
      "lib/ai/runtime/agent.ts",
      "workers/ai-response-worker.ts",
    ];
    for (const rel of arquivos) {
      const src = readFileSync(path.join(RAIZ, rel), "utf8");
      expect(src, rel).toContain("comDiscernimento");
    }
  });
});
