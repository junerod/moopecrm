/**
 * MCP read tool — crm_list_pipelines (Spec 11 §3.1).
 *
 * A descrição sempre prometeu as etapas. Sem elas o modelo precisava de uma
 * segunda chamada por funil (`crm_list_stages`) e, sem `pipeline_id`, essa
 * chamada falhava — o funil chegava como nome solto e o lead parado na etapa
 * não tinha onde ser visto.
 */
import { z } from "zod";

import { listPipelinesHandler } from "@/app/api/v1/pipelines/_handler";
import type { McpToolDefinition } from "../types";

const listInputShape = {
  include_archived: z.boolean().optional().default(false),
};

export const crmListPipelines: McpToolDefinition<typeof listInputShape> = {
  name: "crm_list_pipelines",
  description:
    "Lista pipelines do CRM com seus stages (vocabulary inclusa para renomear lead/deal/won/lost por tenant). " +
    "Cada funil traz stages[] na ordem do quadro: id, name, slug, position, is_won, is_lost. " +
    "Use os ids daqui para filtrar crm_list_leads por stage_id.",
  inputSchema: listInputShape,
  category: "read",
  requiresRole: "agent",
  requiresScope: "mcp:read",
  handler: async (input, ctx) => {
    const result = await listPipelinesHandler(
      ctx.supabase,
      {
        organization_id: ctx.organizationId,
        actor: ctx.actor,
        requestId: ctx.requestId,
      },
      { include_archived: input.include_archived },
    );
    const onlyOrg = result.pipelines.filter((p) => p.organization_id === ctx.organizationId);
    const pipelineIds = onlyOrg.map((p) => p.id);

    const stagesByPipeline = new Map<
      string,
      Array<{
        id: string;
        name: string;
        slug: string;
        position: number;
        is_won: boolean;
        is_lost: boolean;
      }>
    >();
    if (pipelineIds.length > 0) {
      let stagesQuery = ctx.supabase
        .from("crm_stages")
        .select("id, pipeline_id, name, slug, position, is_won, is_lost, is_archived")
        .eq("organization_id", ctx.organizationId)
        .in("pipeline_id", pipelineIds)
        .order("position", { ascending: true });
      if (!input.include_archived) {
        stagesQuery = stagesQuery.eq("is_archived", false);
      }
      const { data: stages, error } = await stagesQuery;
      if (error) throw new Error(error.message);
      for (const s of (stages ?? []) as Array<{
        id: string;
        pipeline_id: string;
        name: string;
        slug: string;
        position: number;
        is_won: boolean;
        is_lost: boolean;
      }>) {
        const lista = stagesByPipeline.get(s.pipeline_id) ?? [];
        lista.push({
          id: s.id,
          name: s.name,
          slug: s.slug,
          position: s.position,
          is_won: s.is_won,
          is_lost: s.is_lost,
        });
        stagesByPipeline.set(s.pipeline_id, lista);
      }
    }

    return {
      pipelines: onlyOrg.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        is_default: p.is_default,
        is_archived: p.is_archived,
        position: p.position,
        vocabulary: p.vocabulary,
        stages: stagesByPipeline.get(p.id) ?? [],
      })),
    };
  },
};
