import { describe, expect, it } from "vitest";

import { CAMINHOS, EXEMPLO_DE_GASTO, PASSOS, ROTULO_DA_PAGINA } from "@/lib/ajuda/modo-misto";
import { isPublicPath } from "@/lib/auth/public-paths";

describe("tutorial público do modo misto", () => {
  it("abre sem sessão, a página e o PDF", () => {
    expect(isPublicPath("/ajuda/modo-misto")).toBe(true);
    expect(isPublicPath("/ajuda/modo-misto.pdf")).toBe(true);
    expect(isPublicPath("/ajuda/outro")).toBe(false);
  });

  it("explica o modo misto e o exemplo de gasto sem nome de cliente", () => {
    const texto = [
      ROTULO_DA_PAGINA,
      ...PASSOS.map((p) => `${p.titulo} ${p.texto}`),
      ...CAMINHOS.map((c) => `${c.titulo} ${c.exemplo} ${c.resposta} ${c.nota}`),
      ...EXEMPLO_DE_GASTO.linhas.map((l) => `${l.nome} ${l.dolar}`),
    ].join("\n");
    expect(texto).toMatch(/Modo misto: a gestão responde o que fechou/);
    expect(texto).toMatch(/não paga o modelo/i);
    expect(texto).toMatch(/US\$ 179|179/);
    expect(texto.toLowerCase()).not.toMatch(/absoluta|tatiana|cloe|deskcomm/);
  });
});