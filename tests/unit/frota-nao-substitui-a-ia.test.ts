import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A frase pronta da frota respondia no lugar do modelo. Quando a trava de
 * texto repetido barrava essa frase, o turno acabava e ninguém respondia.
 * O modelo consulta a ferramenta e escreve. Este teste trava a volta disso.
 */
describe("a frota não substitui a IA", () => {
  const turno = readFileSync(
    path.join(process.cwd(), "lib/agent-engine/agent/inbound-turn.ts"),
    "utf8",
  );

  it("o turno do WhatsApp não manda a frase pronta da frota", () => {
    expect(turno).not.toMatch(/resolverPerguntaDeFrota/);
    expect(turno).not.toMatch(/textoParaFrota/);
    expect(turno).not.toMatch(/o modelo não é chamado/);
    expect(turno).toMatch(/resposta da gestão vetada pela cadeia — a IA responde/);
  });

  it("a cotação entra no turno como fato para a IA copiar", () => {
    expect(turno).toMatch(/blocoDaCotacaoDoTurno/);
    expect(turno).toMatch(/Não invente valor, diárias, Pix nem desconto/);
  });
});
