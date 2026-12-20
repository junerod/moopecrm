import { existsSync, readFileSync } from "node:fs";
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

  it("o HTML traz o checklist remedido, com feito e aberto", () => {
    const html = readFileSync(join(process.cwd(), "public/analise-agentes-absoluta.html"), "utf8");
    expect(html).toContain("Checklist dos agentes da Absoluta");
    expect(html).toContain("e1bfa47d");
    expect(html).toContain("18:27");
    expect(html).toContain("☑");
    expect(html).toContain("☐");
    expect(html).toContain("Foto do veículo");
    expect(html).toContain("MoveGo");
    expect(html).toContain("Grade de horário");
    expect(html).not.toContain("86fc02db");
    expect(html).not.toContain("2cae79e5");
  });
});
