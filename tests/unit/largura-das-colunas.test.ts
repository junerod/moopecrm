import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  LARGURA_DA_FICHA,
  LARGURA_DA_LISTA,
  lerLargura,
  limitarLargura,
} from "@/lib/inbox/largura-das-colunas";

describe("largura da caixa", () => {
  it("segura a medida entre o mínimo e o máximo e ignora lixo", () => {
    expect(limitarLargura(10, LARGURA_DA_LISTA)).toBe(LARGURA_DA_LISTA.min);
    expect(limitarLargura(900, LARGURA_DA_LISTA)).toBe(LARGURA_DA_LISTA.max);
    expect(limitarLargura(Number.NaN, LARGURA_DA_FICHA)).toBe(LARGURA_DA_FICHA.padrao);
    expect(lerLargura(null, LARGURA_DA_LISTA)).toBe(LARGURA_DA_LISTA.padrao);
    expect(lerLargura("400", LARGURA_DA_LISTA)).toBe(400);
  });

  it("as abas quebram a linha em vez de esconder o resto, e a marca do celular fica ao lado do menu", () => {
    const filtros = readFileSync("components/inbox/InboxFilters.tsx", "utf8");
    expect(filtros).toContain("repeat(auto-fit, minmax(4.6rem, 1fr))");
    expect(filtros).toContain("!overflow-visible");
    expect(filtros).toContain("grid-cols-2");
    expect(filtros).not.toContain("flex-nowrap");
    const topo = readFileSync("components/shell/TopBar.tsx", "utf8");
    expect(topo).toContain('data-testid="marca-no-celular"');
    expect(topo).toContain("md:hidden");
  });

  it("a troca na VPS constrói antes de parar o que está no ar", () => {
    const script = readFileSync("scripts/atualizacrmvps.sh", "utf8");
    const build = script.indexOf("pnpm build");
    const troca = script.indexOf("a versao nova ja existe");
    expect(build).toBeGreaterThan(-1);
    expect(troca).toBeGreaterThan(build);
  });
});
