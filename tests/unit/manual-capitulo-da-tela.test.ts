import { describe, expect, it } from "vitest";

import { TELAS } from "@/components/ajuda/AjudaPadrao";
import { capituloPorId } from "@/lib/manual/conteudo";

describe("livro da tela", () => {
  it("cada ajuda abre um capítulo que existe e é o daquela tela", () => {
    expect(TELAS.instagram.capitulo).toBe("instagram");
    expect(TELAS.conexoes.capitulo).toBe("conexoes");
    expect(capituloPorId("instagram")?.titulo).not.toMatch(/WhatsApp/);
    for (const [id, tela] of Object.entries(TELAS)) {
      expect(capituloPorId(tela.capitulo), id).toBeTruthy();
    }
  });
});
