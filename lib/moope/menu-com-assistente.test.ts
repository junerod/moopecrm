import { describe, expect, it } from "vitest";

import { menuDaLocadoraDeveCalar } from "./menu-com-assistente";

describe("menuDaLocadoraDeveCalar", () => {
  it("cala o menu quando o assistente já está publicado", () => {
    expect(menuDaLocadoraDeveCalar("crm:menu:12:34", true)).toBe(true);
  });

  it("deixa o menu sair se ainda não há assistente", () => {
    expect(menuDaLocadoraDeveCalar("crm:menu:12:34", false)).toBe(false);
  });

  it("não mexe em fatura, boleto nem outro disparo", () => {
    expect(menuDaLocadoraDeveCalar("fatura:9:hoje", true)).toBe(false);
    expect(menuDaLocadoraDeveCalar("crm:12:34", true)).toBe(false);
  });
});
