import { describe, expect, it } from "vitest";

import { credentialsListQueryKey } from "@/hooks/ai/useCredentials";

describe("lista de chaves de IA — a empresa entra na chave do cache", () => {
  it("duas empresas não compartilham a mesma entrada", () => {
    const a = credentialsListQueryKey("org-a");
    const b = credentialsListQueryKey("org-b");
    expect(a).not.toEqual(b);
    expect(a[3]).toBe("org-a");
    expect(b[3]).toBe("org-b");
  });
});
