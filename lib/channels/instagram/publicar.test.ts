import { describe, expect, it } from "vitest";

import { imagemPublicaHttps, publicarImagemAprovada } from "./publicar";

describe("publicar só com imagem pública", () => {
  it("recusa texto puro, http e localhost sem chamar a rede", async () => {
    expect(imagemPublicaHttps("")).toBe(false);
    expect(imagemPublicaHttps("http://cdn.exemplo.com/a.jpg")).toBe(false);
    expect(imagemPublicaHttps("https://localhost/a.jpg")).toBe(false);
    expect(imagemPublicaHttps("https://cdn.exemplo.com/a.jpg")).toBe(true);
    const r = await publicarImagemAprovada({
      token: "t",
      accountId: "1",
      graphVersion: "v22.0",
      legenda: "só texto",
      imagemUrl: "nota sem url",
      fetchImpl: (() => {
        throw new Error("não devia chamar a rede");
      }) as unknown as typeof fetch,
    });
    expect(r).toEqual({ ok: false, motivo: "sem_imagem" });
  });
});
