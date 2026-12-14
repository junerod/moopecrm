import { describe, expect, it } from "vitest";

import { chaveDoCrm } from "./repositorio";

describe("caminho no repositório", () => {
  it("começa pela empresa e não sobe pasta", () => {
    const chave = chaveDoCrm("11111111-1111-1111-1111-111111111111", "documentos", "../segredo.pdf");
    expect(chave.startsWith("11111111-1111-1111-1111-111111111111/crm/documentos/")).toBe(true);
    expect(chave).not.toContain("..");
  });
});
