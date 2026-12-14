import { describe, expect, it } from "vitest";

import { pdfFechado } from "./pdf-fechado";

describe("PDF fechado", () => {
  it("nasce como PDF e aguenta acento", async () => {
    const bytes = await pdfFechado({
      titulo: "Proposta de instalação",
      corpo: "Olá, João. O valor fica sob consulta.",
      linhas: [{ nome: "Visita", quantidade: 1, frase: "Serviço. Valor sob consulta." }],
    });
    const cabeca = Buffer.from(bytes.subarray(0, 5)).toString("utf8");
    expect(cabeca).toBe("%PDF-");
  });
});
