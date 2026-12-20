import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isPublicPath } from "@/lib/auth/public-paths";

describe("análise pública dos agentes", () => {
  it("abre o HTML e o PDF sem sessão", () => {
    expect(isPublicPath("/analise-agentes-absoluta.html")).toBe(true);
    expect(isPublicPath("/analise-agentes-absoluta.pdf")).toBe(true);
    expect(isPublicPath("/analise-agentes-absoluta")).toBe(false);
  });

  it("os dois arquivos existem em public/", () => {
    expect(existsSync(join(process.cwd(), "public/analise-agentes-absoluta.html"))).toBe(true);
    expect(existsSync(join(process.cwd(), "public/analise-agentes-absoluta.pdf"))).toBe(true);
  });
});
