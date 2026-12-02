import { describe, expect, it } from "vitest";

import { tokenDeConviteNoNext } from "./token-de-convite-no-next";

describe("tokenDeConviteNoNext", () => {
  it("tira o token do next do login, mesmo percent-encoded", () => {
    expect(tokenDeConviteNoNext("/team/accept-invite/abc.def")).toBe("abc.def");
    expect(
      tokenDeConviteNoNext(encodeURIComponent("/team/accept-invite/abc.def")),
    ).toBe("abc.def");
  });

  it("não inventa convite em destino comum", () => {
    expect(tokenDeConviteNoNext("/app/inbox")).toBeNull();
    expect(tokenDeConviteNoNext(undefined)).toBeNull();
    expect(tokenDeConviteNoNext("")).toBeNull();
  });
});
