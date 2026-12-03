import { describe, expect, it } from "vitest";

import { urlPublicaDoToken } from "./correio-de-acesso";

describe("link de acesso", () => {
  it("abre no domínio do CRM, com o token na própria URL", () => {
    const url = urlPublicaDoToken("https://crm.exemplo.com/", "abc123", "magiclink");
    expect(url).toBe("https://crm.exemplo.com/auth/confirm?token_hash=abc123&type=magiclink");
    expect(url).not.toContain("127.0.0.1");
    expect(url).not.toContain("localhost");
  });
});
