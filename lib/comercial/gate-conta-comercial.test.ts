import { describe, expect, it, vi } from "vitest";

import type { McpContext } from "@/lib/mcp/types";

import { emailEhContaComercial, podeCruzarClientesMoope } from "./gate-conta-comercial";

const ORG = "22222222-2222-4222-8222-222222222222";
const USER = "11111111-1111-4111-8111-111111111111";

function ctxDe(opts: {
  email?: string | null;
  platformAdmin?: boolean;
  linhaComercial?: boolean;
  sessionUserId?: string;
  createdByUserId?: string;
  tabelas?: string[];
}): McpContext {
  const tabelas = opts.tabelas ?? [];
  const from = (table: string) => {
    tabelas.push(table);
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    chain.select = self;
    chain.eq = self;
    chain.is = self;
    chain.maybeSingle = async () => {
      if (table === "platform_admins") {
        return { data: opts.platformAdmin ? { user_id: USER } : null, error: null };
      }
      return { data: null, error: null };
    };
    chain.then = (resolve: (v: unknown) => unknown) => {
      if (table === "channel_sessions") {
        return Promise.resolve({
          data: opts.linhaComercial ? [{ phone_number: "+5561992089343" }] : [{ phone_number: "+5511999990000" }],
          error: null,
        }).then(resolve);
      }
      return Promise.resolve({ data: [], error: null }).then(resolve);
    };
    return chain;
  };

  return {
    organizationId: ORG,
    role: "admin",
    actor: { type: "user", id: USER, role: "admin" },
    apiTokenId: "tok",
    sessionUserId: opts.sessionUserId,
    createdByUserId: opts.createdByUserId,
    actorEmail: opts.email ?? undefined,
    requestId: "req",
    supabase: {
      from,
      auth: {
        admin: {
          getUserById: vi.fn().mockResolvedValue({ data: { user: { email: opts.email } } }),
        },
      },
    } as unknown as McpContext["supabase"],
  };
}

describe("gate da conta comercial", () => {
  it("reconhece o e-mail comercial sem diferenciar maiúscula", () => {
    expect(emailEhContaComercial("Comercial@moope.com.br")).toBe(true);
    expect(emailEhContaComercial("outro@moope.com.br")).toBe(false);
  });

  it("libera só e-mail comercial + super-admin + linha comercial", async () => {
    await expect(
      podeCruzarClientesMoope(
        ctxDe({
          email: "comercial@moope.com.br",
          platformAdmin: true,
          linhaComercial: true,
          sessionUserId: USER,
        }),
      ),
    ).resolves.toBe(true);
  });

  it("outra conta não cruza tenants", async () => {
    const tabelas: string[] = [];
    await expect(
      podeCruzarClientesMoope(
        ctxDe({
          email: "admin@locadora.com",
          platformAdmin: true,
          linhaComercial: true,
          sessionUserId: USER,
          tabelas,
        }),
      ),
    ).resolves.toBe(false);
    expect(tabelas).not.toContain("organizations");
  });

  it("e-mail comercial sem platform admin não cruza", async () => {
    await expect(
      podeCruzarClientesMoope(
        ctxDe({
          email: "comercial@moope.com.br",
          platformAdmin: false,
          linhaComercial: true,
          sessionUserId: USER,
        }),
      ),
    ).resolves.toBe(false);
  });

  it("sem usuário na sessão nem na chave, recusa", async () => {
    await expect(podeCruzarClientesMoope(ctxDe({ email: "comercial@moope.com.br" }))).resolves.toBe(
      false,
    );
  });
});
