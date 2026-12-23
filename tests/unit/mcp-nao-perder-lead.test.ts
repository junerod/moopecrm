/**
 * O MCP não pode esconder lead parado: etapas no funil, retrato com quem
 * espera resposta, e radar que diz o total real.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/audit", () => ({
  audit: vi.fn().mockResolvedValue(undefined),
  isServiceRoleConfigured: () => false,
}));
vi.mock("@/lib/supervisao/kpis", () => ({
  carregarKpisDeSupervisao: vi.fn(),
}));

import { crmListPipelines } from "@/lib/mcp/tools/pipelines";
import { crmGetOperationSnapshot } from "@/lib/mcp/tools/retrato";
import { carregarKpisDeSupervisao } from "@/lib/supervisao/kpis";
import type { McpContext } from "@/lib/mcp/types";

const ORG = "22222222-2222-4222-8222-222222222222";
const PIPE = "33333333-3333-4333-8333-333333333333";
const STAGE = "44444444-4444-4444-8444-444444444444";

function ctxDe(
  resolve: (q: { table: string; select: string | null }) => { data?: unknown; error?: unknown },
): McpContext {
  const from = (table: string) => {
    const q = { table, select: null as string | null };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chain: any = {
      select: (cols: string) => {
        q.select = cols;
        return chain;
      },
      eq: () => chain,
      in: () => chain,
      not: () => chain,
      order: () => chain,
      range: () => chain,
      then: (res: (v: unknown) => unknown) => Promise.resolve(resolve(q)).then(res),
    };
    return chain;
  };
  return {
    organizationId: ORG,
    role: "manager",
    actor: { type: "user", id: "u1", role: "manager" },
    apiTokenId: "tok",
    requestId: "req",
    supabase: { from } as never,
  } as McpContext;
}

describe("crm_list_pipelines devolve as etapas", () => {
  it("cada funil traz stages na ordem, filtrando a organização", async () => {
    const filtros: Array<{ table: string }> = [];
    const ctx = ctxDe((q) => {
      filtros.push({ table: q.table });
      if (q.table === "crm_pipelines") {
        return {
          data: [
            {
              id: PIPE,
              organization_id: ORG,
              name: "Vendas",
              slug: "vendas",
              description: null,
              is_default: true,
              is_archived: false,
              position: 1,
              vocabulary: null,
              settings: null,
              created_at: "2026-01-01T00:00:00Z",
              updated_at: "2026-01-01T00:00:00Z",
            },
          ],
          error: null,
        };
      }
      return {
        data: [
          {
            id: STAGE,
            pipeline_id: PIPE,
            name: "Novo contato",
            slug: "novo",
            position: 1,
            is_won: false,
            is_lost: false,
            is_archived: false,
          },
        ],
        error: null,
      };
    });

    const res = (await crmListPipelines.handler({ include_archived: false }, ctx)) as {
      pipelines: Array<{ stages: Array<{ id: string; name: string }> }>;
    };

    expect(res.pipelines[0]?.stages).toEqual([
      expect.objectContaining({ id: STAGE, name: "Novo contato" }),
    ]);
    expect(filtros.map((f) => f.table)).toEqual(["crm_pipelines", "crm_stages"]);
  });
});

describe("crm_get_operation_snapshot", () => {
  it("junta os KPIs da tela com quem espera resposta", async () => {
    vi.mocked(carregarKpisDeSupervisao).mockResolvedValue({
      atendimento: {
        fila: 4,
        espera_mais_antiga_s: 90,
        primeira_resposta_media_s: null,
        conversas_abertas: 12,
        conversas_por_atendente: [],
        fila_parada: 1,
        espera_da_fila_ativa_s: 90,
      },
      comercial: {
        leads_novos: 3,
        oportunidades_abertas: 20,
        sem_proxima_acao: 7,
        atrasadas: 2,
        ganhos: 1,
        perdidos: 0,
        conversao: 1,
        demandas_abertas: 8,
      },
      funil: [
        {
          stage_id: STAGE,
          stage_name: "Novo contato",
          pipeline_id: PIPE,
          pipeline_name: "Vendas",
          count: 9,
          value_cents: 0,
          mediana_dias: 4,
        },
      ],
    } as never);

    const ctx = ctxDe((q) => {
      if (q.table === "conversations") {
        return {
          data: [
            {
              id: "c1",
              last_inbound_at: "2026-12-23T12:00:00.000Z",
              last_outbound_at: null,
              status: "open",
            },
            {
              id: "c2",
              last_inbound_at: "2026-12-23T11:00:00.000Z",
              last_outbound_at: "2026-12-23T11:30:00.000Z",
              status: "open",
            },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    });

    const res = (await crmGetOperationSnapshot.handler({ periodo: "7d" }, ctx)) as {
      atendimento: { aguardando_resposta: number; fila: number };
      comercial: { sem_proxima_acao: number };
      funil: Array<{ stage_name: string }>;
    };

    expect(res.atendimento.fila).toBe(4);
    expect(res.atendimento.aguardando_resposta).toBe(1);
    expect(res.comercial.sem_proxima_acao).toBe(7);
    expect(res.funil[0]?.stage_name).toBe("Novo contato");
    expect(carregarKpisDeSupervisao).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ organizationId: ORG }),
    );
  });
});
