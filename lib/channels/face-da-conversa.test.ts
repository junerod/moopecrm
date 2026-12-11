import { describe, expect, it } from "vitest";

import { faceDaConversa, rotuloDaFace } from "./face-da-conversa";

describe("face da conversa", () => {
  it("número é WhatsApp, qualquer transporte", () => {
    expect(faceDaConversa({ provider: "waha" })).toBe("whatsapp");
    expect(faceDaConversa({ provider: "meta_cloud" })).toBe("whatsapp");
    expect(rotuloDaFace("whatsapp")).toBe("WhatsApp");
  });

  it("DM sem marca antiga continua Direct — não vira Instagram", () => {
    expect(faceDaConversa({ provider: "instagram", metadata: {} })).toBe("direct");
    expect(faceDaConversa({ provider: "instagram", metadata: null })).toBe("direct");
    expect(rotuloDaFace("direct")).toBe("Direct");
  });

  it("comentário no post é Instagram, e o Direct não é rebaixado", () => {
    expect(
      faceDaConversa({ provider: "instagram", metadata: { entrada: "comentario" } }),
    ).toBe("instagram");
    expect(
      faceDaConversa({ provider: "instagram", metadata: { entrada: "direct" } }),
    ).toBe("direct");
  });

  it("canal desconhecido não inventa cara", () => {
    expect(faceDaConversa({ provider: null })).toBeNull();
    expect(faceDaConversa({ provider: "fax" })).toBeNull();
  });
});
