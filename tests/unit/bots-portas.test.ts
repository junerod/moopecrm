import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("portas dos bots", () => {
  it("os modelos ficam na porta Bots, e o cartão fala em vez de mostrar pause", () => {
    const pagina = readFileSync("app/app/ai/followups/page.tsx", "utf8");
    const bots = pagina.indexOf('TabsContent value="bots"');
    const atalhos = pagina.indexOf("<AtalhosDeBot");
    expect(bots).toBeGreaterThan(-1);
    expect(atalhos).toBeGreaterThan(bots);
    expect(pagina).toContain("lg:!grid-cols-5");

    const lista = readFileSync("app/app/ai/followups/_components/FlowsList.tsx", "utf8");
    expect(lista).toContain("Pausa se uma pessoa assumir");
    expect(lista).toContain("Abrir quadro");
    expect(lista).not.toContain("font-mono");
    expect(lista).not.toContain(">Handoff<");
  });
});
