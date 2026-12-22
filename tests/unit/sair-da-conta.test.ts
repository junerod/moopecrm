import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { isPublicPath } from "@/lib/auth/public-paths";
import { nomesDeCookieDoLogout } from "@/lib/auth/cookies-do-logout";

const RAIZ = path.join(__dirname, "../..");

describe("sair da conta", () => {
  it("a rota é pública — sessão caída não passa pelo redirect do proxy", () => {
    expect(isPublicPath("/sair")).toBe(true);
    expect(isPublicPath("/sair/outro")).toBe(false);
  });

  it("apaga a sessão, os pedaços dela, a empresa ativa e o impersonate", () => {
    expect(
      nomesDeCookieDoLogout([
        "sb-deskcomm-auth.0",
        "sb-deskcomm-auth.1",
        "outro",
      ]).sort(),
    ).toEqual(
      ["active_org", "deskcomm-impersonate", "sb-deskcomm-auth", "sb-deskcomm-auth.0", "sb-deskcomm-auth.1"].sort(),
    );
  });

  it("o menu e a plataforma navegam para /sair, não chamam a action", () => {
    const menu = readFileSync(path.join(RAIZ, "components/shell/UserMenu.tsx"), "utf8");
    const plataforma = readFileSync(
      path.join(RAIZ, "components/admin/SaidaDaPlataforma.tsx"),
      "utf8",
    );
    const rota = readFileSync(path.join(RAIZ, "app/sair/route.ts"), "utf8");
    expect(menu).toMatch(/href="\/sair"/);
    expect(menu).not.toMatch(/actions\/auth\/signOut/);
    expect(plataforma).toMatch(/action="\/sair"/);
    expect(plataforma).not.toMatch(/actions\/auth\/signOut/);
    expect(rota).toMatch(/NextResponse\.redirect/);
    expect(rota).toMatch(/\/login/);
    expect(rota).toMatch(/NEXT_PUBLIC_APP_URL/);
    expect(rota).not.toMatch(/new URL\("\/login", request\.url\)/);
  });

  it("sessão caída no proxy vira ausência de usuário, e a segurança sai por /sair", () => {
    const proxy = readFileSync(path.join(RAIZ, "proxy.ts"), "utf8");
    const seguranca = readFileSync(
      path.join(RAIZ, "app/app/settings/security/_client.tsx"),
      "utf8",
    );
    expect(proxy).toMatch(/auth\.getUser\(\)\.catch\(/);
    expect(seguranca).toMatch(/\/sair\?escopo=todos/);
    expect(seguranca).not.toMatch(/signOutEverywhere/);
  });
});
