import JSZip from "jszip";
import { describe, expect, it } from "vitest";

import { preencherDocx, preencherXml, textoDoDocx } from "./docx-chaves";

describe("chaves no Word", () => {
  it("junta a chave cortada em dois pedaços e troca pelo nome", () => {
    const xml =
      "<w:p><w:r><w:t>{{no</w:t></w:r><w:r><w:t>me}}</w:t></w:r></w:p>";
    const sai = preencherXml(xml, { nome: "Ana" });
    expect(sai).toContain("Ana");
    expect(sai).not.toContain("{{");
  });

  it("deixa a chave que a ficha ainda não tem", () => {
    const xml = "<w:p><w:r><w:t>CPF {{cpf}}</w:t></w:r></w:p>";
    expect(preencherXml(xml, { nome: "Ana" })).toContain("{{cpf}}");
  });

  it("preenche um docx e o texto lido volta com o nome", async () => {
    const zip = new JSZip();
    zip.file(
      "word/document.xml",
      `<?xml version="1.0"?><w:document><w:body><w:p><w:r><w:t>Olá {{nome}}</w:t></w:r></w:p></w:body></w:document>`,
    );
    const bruto = await zip.generateAsync({ type: "uint8array" });
    const preenchido = await preencherDocx(bruto, { nome: "Ana" });
    expect(await textoDoDocx(preenchido)).toBe("Olá Ana");
  });
});
