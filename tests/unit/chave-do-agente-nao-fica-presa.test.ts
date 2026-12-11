import { describe, expect, it } from "vitest";

import { versaoSeguraAChave } from "@/lib/ai/credenciais/em-uso";

const NO_AR = "11111111-1111-4111-8111-111111111111";
const ANTIGA = "22222222-2222-4222-8222-222222222222";

describe("a chave só fica presa na versão que está no ar", () => {
  it("a versão publicada segura a chave", () => {
    expect(
      versaoSeguraAChave(NO_AR, { archived_at: null, published_version_id: NO_AR }),
    ).toBe(true);
  });

  it("a versão que já saiu de cena não segura", () => {
    expect(
      versaoSeguraAChave(ANTIGA, { archived_at: null, published_version_id: NO_AR }),
    ).toBe(false);
  });

  it("agente arquivado não segura", () => {
    expect(
      versaoSeguraAChave(NO_AR, {
        archived_at: "2026-12-10T00:00:00.000Z",
        published_version_id: NO_AR,
      }),
    ).toBe(false);
  });
});
