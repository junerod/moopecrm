/**
 * Retrato da operação para quem pergunta de fora (ChatGPT, Cursor) ou pela
 * Análise. Os números vêm de `carregarKpisDeSupervisao` — a mesma fonte da
 * tela — mais a conta de quem espera resposta, que o KPI ainda não media.
 *
 * Sem este retrato o modelo varria listas com teto e concluía o dia com uma
 * amostra. A primeira pergunta certa é "quantos estão parados?", não "liste 10".
 */
import { z } from "zod";

import { contarConversasAguardandoResposta } from "@/lib/inbox/aguardando-resposta";
import { carregarKpisDeSupervisao } from "@/lib/supervisao/kpis";
import { janelaDoPeriodo } from "@/lib/supervisao/periodo";
import { contarLeadsPorClienteMoope } from "@/lib/comercial/enriquecer-mcp";
import type { McpToolDefinition } from "../types";

const inputShape = {
  periodo: z.enum(["hoje", "7d", "30d"]).optional().default("7d"),
};

export const crmGetOperationSnapshot: McpToolDefinition<typeof inputShape> = {
  name: "crm_get_operation_snapshot",
  description:
    "Retrato da operação agora: fila, conversas abertas, quantas esperam resposta nossa " +
    "(aguardando_resposta), oportunidades abertas, sem próximo passo, atrasadas, ganhos, " +
    "perdidos, conversão e o funil por etapa. periodo='hoje'|'7d'|'30d' (padrão 7d) recorta " +
    "os números de período; fila, conversas abertas, aguardando_resposta e funil são o agora. " +
    "Comece por aqui. Depois liste com crm_list_conversations awaiting_reply=true e " +
    "crm_list_at_risk_leads, paginando enquanto has_more for true. Não invente contagem que " +
    "este retrato não devolveu. Na conta comercial autorizada, comercial.clientes_moope conta " +
    "oportunidades abertas já clientes, possíveis, ambíguas e ainda só lead.",
  inputSchema: inputShape,
  category: "read",
  requiresRole: "agent",
  requiresScope: "mcp:read",
  handler: async (input, ctx) => {
    const periodo = input.periodo ?? "7d";
    const { from, to } = janelaDoPeriodo(periodo);
    const [kpis, espera, clientesMoope] = await Promise.all([
      carregarKpisDeSupervisao(ctx.supabase, {
        organizationId: ctx.organizationId,
        from,
        to,
      }),
      contarConversasAguardandoResposta(ctx.supabase, ctx.organizationId),
      contarLeadsPorClienteMoope(ctx),
    ]);

    return {
      periodo,
      de: from.toISOString(),
      ate: to.toISOString(),
      atendimento: {
        fila: kpis.atendimento.fila,
        espera_mais_antiga_s: kpis.atendimento.espera_mais_antiga_s,
        conversas_abertas: kpis.atendimento.conversas_abertas,
        aguardando_resposta: espera.total,
        aguardando_resposta_e_piso: espera.atingiu_teto,
        fila_parada: kpis.atendimento.fila_parada,
      },
      comercial: {
        leads_novos: kpis.comercial.leads_novos,
        oportunidades_abertas: kpis.comercial.oportunidades_abertas,
        sem_proxima_acao: kpis.comercial.sem_proxima_acao,
        atrasadas: kpis.comercial.atrasadas,
        ganhos: kpis.comercial.ganhos,
        perdidos: kpis.comercial.perdidos,
        conversao: kpis.comercial.conversao,
        demandas_abertas: kpis.comercial.demandas_abertas,
        ...(clientesMoope ? { clientes_moope: clientesMoope } : {}),
      },
      funil: kpis.funil.map((e) => ({
        stage_id: e.stage_id,
        stage_name: e.stage_name,
        pipeline_id: e.pipeline_id,
        pipeline_name: e.pipeline_name,
        count: e.count,
        mediana_dias: e.mediana_dias,
      })),
    };
  },
};
