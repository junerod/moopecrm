import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("radar de risco na tela", () => {
  it("o aviso fecha numa linha e a lista usa a largura, em vez de uma coluna de 7rem", () => {
    const lista = readFileSync("app/app/radar/_components/RiskRadarList.tsx", "utf8");
    expect(lista).toContain("aria-expanded");
    expect(lista).toContain("minmax(0,1.6fr)");
    expect(lista).not.toContain("md:grid-cols-[7rem_1fr_11rem_auto]");
    expect(lista).not.toContain("slice(0, 8)");
  });
});
