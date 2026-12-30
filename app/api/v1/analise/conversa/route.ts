/**
 * POST /api/v1/analise/conversa — o gestor pergunta sobre a própria operação.
 *
 * O retrato é calculado aqui, não aceito do navegador. As leituras são as
 * mesmas funções do MCP, chamadas no processo, com a sessão de quem perguntou.
 * Não envia mensagem e não move funil.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { LEITURAS_DA_ANALISE, PASSOS_DA_ANALISE } from "@/lib/analise/leituras";
import { instrucaoDaAnalise, rotulosDasConsultas, textoDoRetrato } from "@/lib/analise/retrato";
import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import {
  LlmBudgetExceededError,
  LlmModelNotEnabledError,
  LlmNotConfiguredError,
  LlmProviderUnknownError,
  llmEdgeConfigFromEnv,
  runModelCall,
} from "@/lib/agent-engine/edge/llm/run-model-call";
import { pickToolsFromMcp, type RuntimeHandoffSignal } from "@/lib/ai/runtime/tools";
import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { recortarSupervisao, veNoDiagnostico } from "@/lib/analise/recorte";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { lerModulos } from "@/lib/catalogo/store";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import type { McpAuthResult } from "@/lib/mcp/auth";
import { catalogEntry } from "@/lib/mcp/tools/catalog";
import type { McpContext } from "@/lib/mcp/types";
import { carregarKpisDeSupervisao } from "@/lib/supervisao/kpis";
import { contarLeadsPorClienteMoope } from "@/lib/comercial/enriquecer-mcp";
import { janelaDoPeriodo } from "@/lib/supervisao/periodo";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  pergunta: z.string().trim().min(1).max(2000),
  periodo: z.enum(["hoje", "7d", "30d"]).default("7d"),
  historico: z
    .array(
      z.object({
        papel: z.enum(["gestor", "analise"]),
        texto: z.string().max(4000),
      }),
    )
    .max(12)
    .default([]),
});

function nomesDasFerramentas(result: {
  steps?: Array<{ toolCalls?: Array<{ toolName?: string }> }>;
}): string[] {
  const nomes: string[] = [];
  for (const step of result.steps ?? []) {
    for (const call of step.toolCalls ?? []) {
      if (call.toolName) nomes.push(call.toolName);
    }
  }
  return nomes;
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "analise", modulo: "analise", nivel: "consulta" });
  if (!authz.ok) return authz.response;
  const modulos = await lerModulos(createAdminClient(), authz.org.orgId);
  if (!modulos.diagnostico) {
    return fail("forbidden", "O diagnóstico está desligado.", 403, { requestId });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", "Escreva a pergunta.", 422, { requestId });
  }

  const { pergunta, periodo, historico } = parsed.data;
  const { from, to } = janelaDoPeriodo(periodo);

  let retrato: string | null = null;
  try {
    const supabase = await createClient();
    const kpis = recortarSupervisao(
      await carregarKpisDeSupervisao(supabase, {
        organizationId: authz.org.orgId,
        from,
        to,
      }),
      await lerAcesso(createAdminClient(), authz.org.orgId, authz.user.id),
      authz.org.role,
    );
    const ctxContagem: McpContext = {
      organizationId: authz.org.orgId,
      role: authz.org.role,
      actor: { type: "user", id: authz.user.id, role: authz.org.role },
      apiTokenId: authz.user.id,
      sessionUserId: authz.user.id,
      actorEmail: authz.user.email,
      requestId,
      supabase: createAdminClient(),
    };
    retrato = textoDoRetrato({
      periodo,
      fila: kpis.atendimento.fila,
      conversasAbertas: kpis.atendimento.conversas_abertas,
      semProximaAcao: kpis.comercial.sem_proxima_acao,
      atrasadas: kpis.comercial.atrasadas,
      leadsNovos: kpis.comercial.leads_novos,
      ganhos: kpis.comercial.ganhos,
      perdidos: kpis.comercial.perdidos,
      funil: kpis.funil.map((e) => ({ etapa: e.stage_name, quantidade: e.count })),
      clientesMoope: await contarLeadsPorClienteMoope(ctxContagem),
    });
  } catch (err) {
    logger.warn("analise: retrato não carregou", {
      organization_id: authz.org.orgId,
      request_id: requestId,
      motivo: err instanceof Error ? err.message : "erro",
    });
  }

  let pool;
  try {
    pool = getRequestPool();
  } catch {
    return fail(
      "unavailable",
      "A conversa precisa do banco da instalação. O retrato da tela continua.",
      503,
      { requestId },
    );
  }

  const admin = createAdminClient();
  const auth: McpAuthResult = {
    organizationId: authz.org.orgId,
    role: authz.org.role,
    actor: { type: "user", id: authz.user.id, role: authz.org.role },
    apiTokenId: authz.user.id,
    scopes: ["mcp:read"],
  };
  const ctx: McpContext = {
    organizationId: authz.org.orgId,
    role: authz.org.role,
    actor: auth.actor,
    apiTokenId: authz.user.id,
    sessionUserId: authz.user.id,
    actorEmail: authz.user.email,
    requestId,
    supabase: admin,
  };
  const handoffSignal: RuntimeHandoffSignal = { triggered: false };
  const acesso = await lerAcesso(admin, authz.org.orgId, authz.user.id);
  const toolIds = LEITURAS_DA_ANALISE.filter((id) => {
    if (
      id === "crm_get_queue_status" ||
      id === "crm_list_conversations" ||
      id === "crm_get_conversation" ||
      id === "crm_get_conversation_history"
    ) {
      return veNoDiagnostico(acesso, "atendimento", authz.org.role);
    }
    if (id === "crm_get_operation_snapshot") {
      return (
        veNoDiagnostico(acesso, "atendimento", authz.org.role) ||
        veNoDiagnostico(acesso, "funis", authz.org.role)
      );
    }
    if (
      id === "crm_list_leads" ||
      id === "crm_get_lead" ||
      id === "crm_identificar_cliente_moope" ||
      id === "crm_list_pipelines" ||
      id === "crm_list_at_risk_leads"
    ) {
      return veNoDiagnostico(acesso, "funis", authz.org.role);
    }
    return true;
  });
  const tools = pickToolsFromMcp({
    supabase: admin,
    ctx,
    auth,
    toolIds: [...toolIds],
    handoffToolEnabled: false,
    pipelineIds: [],
    handoffSignal,
  });

  try {
    const { result } = await runModelCall(pool, llmEdgeConfigFromEnv(env), {
      tenantId: authz.org.orgId,
      purpose: 'analise_da_operacao',
      system: instrucaoDaAnalise(retrato),
      maxSteps: PASSOS_DA_ANALISE,
      tools,
      messages: [
        ...historico
          .filter((m) => m.texto.trim().length > 0)
          .map((m) => ({
            role: m.papel === "gestor" ? ("user" as const) : ("assistant" as const),
            content: m.texto,
          })),
        { role: "user" as const, content: pergunta },
      ],
    });

    const texto = (result.text ?? "").trim();
    const consultas = rotulosDasConsultas(nomesDasFerramentas(result), (nome) => catalogEntry(nome)?.rotulo);
    return ok(
      {
        texto:
          texto ||
          "Não consegui formular a resposta. Os números do retrato continuam valendo.",
        consultas,
      },
      { requestId },
    );
  } catch (err) {
    if (err instanceof LlmNotConfiguredError) {
      return ok(
        {
          texto:
            "Não há chave validada para responder. Em Provedores, confirme que a chave está ativa. O retrato acima continua.",
          consultas: [],
          sem_modelo: true,
        },
        { requestId },
      );
    }
    if (err instanceof LlmProviderUnknownError || err instanceof LlmModelNotEnabledError) {
      return ok(
        {
          texto:
            "A chave está ligada, mas o modelo deste ponto não está liberado. O retrato acima continua. Ajuste o modelo em Provedores.",
          consultas: [],
          sem_modelo: true,
        },
        { requestId },
      );
    }
    if (err instanceof LlmBudgetExceededError) {
      return ok(
        {
          texto:
            "O teto de gasto com inteligência deste mês foi atingido. O retrato continua. Ajuste o teto em Uso de IA, ou espere a virada do mês.",
          consultas: [],
          orcamento: true,
        },
        { requestId },
      );
    }
    logger.error("analise: a conversa falhou", {
      organization_id: authz.org.orgId,
      request_id: requestId,
      motivo: err instanceof Error ? err.name : "erro",
    });
    return fail(
      "ai_provider_error",
      "Não consegui responder agora. O retrato da tela continua.",
      502,
      { requestId },
    );
  }
}
