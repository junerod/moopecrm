import { describe, expect, it } from "vitest";

import { ESCOPOS_DO_NEGOCIO, montarUrlDoNegocio, trocarCodigoPorNegocio } from "./oauth";

const APP = { appId: "123", appSecret: "s", graphVersion: "v22.0" };

describe("consentimento do Meta Business", () => {
  it("abre o login do Facebook com leitura de anúncios, não o do Instagram", () => {
    const url = montarUrlDoNegocio({
      app: APP,
      redirectUri: "https://crm.exemplo.com/api/v1/channels/meta-business/oauth/callback",
      state: "abc",
    });
    expect(url).toContain("https://www.facebook.com/v22.0/dialog/oauth");
    expect(url).not.toContain("instagram.com");
    for (const escopo of ESCOPOS_DO_NEGOCIO) expect(url).toContain(escopo);
  });

  it("troca o código pelo token longo e pelo nome, e não inventa pessoa", async () => {
    const fetchImpl = async (input: RequestInfo | URL) => {
      const href = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (href.includes("fb_exchange_token")) return Response.json({ access_token: "longo" });
      if (href.includes("oauth/access_token")) return Response.json({ access_token: "curto" });
      return Response.json({ id: "99", name: "Marina" });
    };
    const r = await trocarCodigoPorNegocio({
      app: APP,
      code: "code-1",
      redirectUri: "https://crm.exemplo.com/cb",
      fetchImpl: fetchImpl as typeof fetch,
    });
    expect(r).toEqual({ userId: "99", nome: "Marina", token: "longo" });
  });
});
