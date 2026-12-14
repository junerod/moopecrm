import { describe, expect, it } from "vitest";

import { catalogoLigado, comCatalogoNoTurno, diagnosticoLigado, TOOL_CONSULTAR_CATALOGO } from "./modulos";
import { centavosDeTexto, itemDeCatalogoSchema, textoDoItem } from "./item";

describe("módulo do catálogo", () => {
  it("nasce desligado", () => {
    expect(catalogoLigado(null)).toBe(false);
    expect(catalogoLigado({})).toBe(false);
    expect(catalogoLigado({ modulos: { catalogo: "true" } })).toBe(false);
    expect(catalogoLigado({ modulos: { catalogo: true } })).toBe(true);
    expect(diagnosticoLigado(null)).toBe(true);
    expect(diagnosticoLigado({ modulos: { diagnostico: true } })).toBe(true);
    expect(diagnosticoLigado({ modulos: { catalogo: true } })).toBe(true);
    expect(diagnosticoLigado({ modulos: { diagnostico: false } })).toBe(false);
  });

  it("a consulta só entra no turno com o módulo ligado", () => {
    const base = ["crm_search_products", TOOL_CONSULTAR_CATALOGO];
    expect(comCatalogoNoTurno(base, {})).toEqual(["crm_search_products"]);
    expect(comCatalogoNoTurno(["crm_search_products"], { modulos: { catalogo: true } })).toEqual([
      "crm_search_products",
      TOOL_CONSULTAR_CATALOGO,
    ]);
  });
});

describe("item do catálogo", () => {
  it("sob consulta recusa valor, e fixo exige centavos", () => {
    expect(
      itemDeCatalogoSchema.safeParse({
        kind: "servico",
        name: "Consulta",
        price_mode: "sob_consulta",
        price_cents: 100,
      }).success,
    ).toBe(false);
    expect(
      itemDeCatalogoSchema.safeParse({
        kind: "produto",
        name: "Cadeira",
        price_mode: "fixo",
      }).success,
    ).toBe(false);
    const ok = itemDeCatalogoSchema.safeParse({
      kind: "servico",
      name: "Consulta",
      price_mode: "sob_consulta",
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.price_cents).toBeUndefined();
  });

  it("lê 1.800,50 como centavos, sem inventar o que está vazio", () => {
    expect(centavosDeTexto("1.800,50")).toBe(180050);
    expect(centavosDeTexto("")).toBe(null);
    expect(centavosDeTexto("dez")).toBe(null);
  });

  it("a frase de sob consulta não traz número de dinheiro", () => {
    const texto = textoDoItem({
      name: "Avaliação",
      kind: "servico",
      price_mode: "sob_consulta",
      description: "Primeira conversa.",
    });
    expect(texto).toMatch(/Valor sob consulta/);
    expect(texto).not.toMatch(/R\$/);
    expect(texto).not.toMatch(/\d/);
  });

  it("a frase de preço fixo repete o centavo gravado", () => {
    const texto = textoDoItem({
      name: "Cadeira",
      kind: "produto",
      unit: "peça",
      price_mode: "fixo",
      price_cents: 180050,
      currency: "BRL",
    });
    expect(texto).toMatch(/R\$ 1\.800,50 por peça/);
  });

  it("fora de linha aparece na frase e não inventa estoque", () => {
    const texto = textoDoItem({
      name: "Cadeira",
      kind: "produto",
      price_mode: "sob_consulta",
      availability: "indisponivel",
    });
    expect(texto).toMatch(/Fora de linha/);
    expect(texto).not.toMatch(/\d/);
  });
});
