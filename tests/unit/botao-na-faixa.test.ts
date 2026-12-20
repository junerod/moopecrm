import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * O outline usa `text-text`. No tema claro isso é `#0b1f3a`, a mesma cor da
 * faixa. Sem a regra abaixo, "Como usar" some no header de Modelos prontos
 * e em qualquer outra ação outline que sente nessa faixa.
 */
const RAIZ = process.cwd();

describe("botão outline na faixa marinho", () => {
  it("o cabeçalho marca a coluna de ações da faixa", () => {
    const fonte = readFileSync(path.join(RAIZ, "components/ds/PageHeader.tsx"), "utf8");
    expect(fonte).toContain("data-faixa-acoes");
  });

  it("a folha pinta o outline padrão de branco com letra marinho", () => {
    const css = readFileSync(path.join(RAIZ, "app/globals.css"), "utf8");
    expect(css).toContain("[data-faixa-acoes]");
    expect(css).toContain("bg-transparent.text-text:not([class*=\"!bg-\"])");
    expect(css).toMatch(/background-color:\s*#ffffff\s*!important/);
    expect(css).toMatch(/color:\s*#0b1f3a\s*!important/);
  });
});
