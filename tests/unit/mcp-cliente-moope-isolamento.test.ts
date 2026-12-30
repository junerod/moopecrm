import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/audit", () => ({
  audit: vi.fn().mockResolvedValue(undefined),
  isServiceRoleConfigured: () => false,
}));

import { crmIdentificarClienteMoope } from "@/lib/mcp/tools/identificar-cliente-moope";
import { crmListLeads } from "@/lib/mcp/tools/leads";
import type { McpContext } from "@/lib/mcp/types";

const ORG = "22222222-2222-4222-8222-222222222222";

function ctxSemGate(tabelas: string[]): McpContext {
  const from = (table: string) => {
    tabelas.push(table);
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    chain.select = self;
    chain.eq = self;
    chain.is = self;
    chain.in = self;
    chain.or = self;
    chain.not = self;
    chain.order = self;
    chain.limit = self;
    chain.maybeSingle = async () => ({ data: null, error: null });
    chain.then = (resolve: (v: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolve);
    return chain;
  };
  return {
    organizationId: ORG,
    role: "manager",
    actor: { type: "user", id: "u1", role: "manager" },
    apiTokenId: "tok",
    requestId: "req",
    supabase: { from } as unknown as McpContext["supabase"],
  };
}

describe("MCP cliente MOOPE — isolamento", () => {
  it("conta sem gate não lê organizations nem devolve cliente_moope", async () => {
    const tabelas: string[] = [];
    const r = (await crmIdentificarClienteMoope.handler(
      { cnpj: "11222333000181" },
      ctxSemGate(tabelas),
    )) as { encontrado: boolean; aviso?: string };

    expect(r.encontrado).toBe(false);
    expect(r.aviso).toMatch(/conta comercial/);
    expect(tabelas).not.toContain("organizations");
  });

  it("lista de leads de outra conta não ganha o bloco cliente_moope", async () => {
    const tabelas: string[] = [];
    const ctx = ctxSemGate(tabelas);
    const lead = {
      id: "d0000000-0000-4000-8000-000000000001",
      organization_id: ORG,
      pipeline_id: "e0000000-0000-4000-8000-000000000001",
      stage_id: "55555555-5555-4555-8555-555555555551",
      title: "Pedido",
      status: "open",
      owner_user_id: null,
      tags: [],
      created_at: new Date().toISOString(),
    };

    ctx.supabase = {
      from: (table: string) => {
        tabelas.push(table);
        const chain: Record<string, unknown> = {};
        const self = () => chain;
        chain.select = self;
        chain.eq = self;
        chain.is = self;
        chain.in = self;
        chain.or = self;
        chain.not = self;
        chain.order = self;
        chain.limit = self;
        chain.maybeSingle = async () => ({ data: lead, error: null });
        chain.then = (resolve: (v: unknown) => unknown) =>
          Promise.resolve({
            data: table === "crm_leads" ? [lead] : table === "crm_stages" ? [{ id: lead.stage_id, name: "Novo" }] : [],
            error: null,
          }).then(resolve);
        return chain;
      },
      auth: { admin: { getUserById: vi.fn() } },
    } as unknown as McpContext["supabase"];

    const r = (await crmListLeads.handler({ limit: 20 }, ctx)) as {
      leads: Array<Record<string, unknown>>;
    };
    expect(r.leads[0]?.cliente_moope).toBeUndefined();
    expect(tabelas).not.toContain("organizations");
  });
});
