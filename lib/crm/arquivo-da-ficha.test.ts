import { describe, expect, it } from "vitest";

import { arquivoAceito } from "./arquivo-da-ficha";

describe("arquivo da ficha", () => {
  it("aceita um PDF de verdade e recusa executável e HTML", () => {
    const pdf = new Uint8Array(Buffer.from("%PDF-1.4\n"));
    expect(arquivoAceito("contrato.pdf", pdf).ok).toBe(true);
    const exe = new Uint8Array(Buffer.from("MZ...."));
    expect(arquivoAceito("virus.exe", exe).ok).toBe(false);
    const html = new Uint8Array(Buffer.from("<html><script>"));
    expect(arquivoAceito("pagina.html", html).ok).toBe(false);
  });

  it("docx precisa ser um zip", () => {
    const falso = new Uint8Array(Buffer.from("nao e zip"));
    expect(arquivoAceito("modelo.docx", falso).ok).toBe(false);
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0]);
    expect(arquivoAceito("modelo.docx", zip).ok).toBe(true);
  });
});
