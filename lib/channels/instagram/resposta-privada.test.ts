import { describe, expect, it } from "vitest";

import { podeResponderEmPrivado } from "./resposta-privada";

describe("resposta privada", () => {
  it("só cabe em comentário que ainda não foi respondido", () => {
    expect(podeResponderEmPrivado(null)).toBe(false);
    expect(podeResponderEmPrivado({ entrada: "direct" })).toBe(false);
    expect(podeResponderEmPrivado({ entrada: "comentario", resposta_privada: true })).toBe(false);
    expect(podeResponderEmPrivado({ entrada: "comentario" })).toBe(true);
  });
});
