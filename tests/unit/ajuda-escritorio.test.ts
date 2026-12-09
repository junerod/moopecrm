import { describe, expect, it } from "vitest";

import {
  COLUNAS,
  ESCRITA,
  ETAPAS,
  IA_NAO_RECEBE,
  IA_RECEBE,
  LEITURA,
  NAO_VIAJA,
  PESSOA,
  PROCESSO,
  ROTULO_DO_ESCRITORIO,
} from "@/lib/ajuda/escritorio";
import { isPublicPath } from "@/lib/auth/public-paths";

describe("manual público do escritório", () => {
  it("abre sem sessão", () => {
    expect(isPublicPath("/ajuda/facejus")).toBe(true);
    expect(isPublicPath("/ajuda/facejus/secreto")).toBe(false);
    expect(isPublicPath("/ajuda/escritorio")).toBe(true);
  });

  it("lista o que viaja e o que a inteligência recebe, sem nome de cliente", () => {
    const texto = [
      ROTULO_DO_ESCRITORIO,
      ...PESSOA,
      ...PROCESSO,
      ...COLUNAS,
      ...ETAPAS.flat(),
      ...NAO_VIAJA,
      ...LEITURA.flatMap((b) => [b.titulo, ...b.itens]),
      ...ESCRITA,
      ...IA_RECEBE,
      ...IA_NAO_RECEBE,
    ].join("\n");
    expect(texto).toMatch(/Telefone, só quando vira número do Brasil/);
    expect(texto).toMatch(/valor da causa, em centavos/);
    expect(texto).toMatch(/não acorda a inteligência do CRM/);
    expect(texto).toMatch(/Até 8 documentos/);
    expect(texto).toMatch(/Número do processo, vara, juiz/);
    expect(texto.toLowerCase()).not.toMatch(/absoluta|tatiana|cloe|deskcomm/);
  });
});
