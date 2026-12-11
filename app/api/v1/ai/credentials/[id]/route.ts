/**
 * DELETE /api/v1/ai/credentials/:id (admin)
 *
 * Bloqueia só se a versão NO AR de um agente usa esta chave.
 * Versão antiga solta a chave (o trigger deixa o nulo) e aí a linha sai.
 * A FK ON DELETE RESTRICT continua sendo a última linha.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { versaoSeguraAChave } from "@/lib/ai/credenciais/em-uso";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await ctx.params;

  const authz = await requireRole("admin", { requestId, resource: "ai_credentials" });
  if (!authz.ok) return authz.response;
  const { user: authUser, org: activeOrg } = authz;

  const admin = createAdminClient();

  const { data: cred, error: fetchErr } = await admin
    .from("ai_provider_credentials")
    .select("id, organization_id, provider, label, api_key_last4")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    return fail("internal_error", "Erro ao consultar credential.", 500, { requestId });
  }
  if (!cred || cred.organization_id !== activeOrg.orgId) {
    return fail("not_found", "Credential não encontrada.", 404, { requestId });
  }

  // Está referenciada por alguma versão que é published_version_id de agent ativo?
  const { data: linked, error: linkErr } = await admin
    .from("ai_agent_versions")
    .select(
      "id, agent_id, ai_agents!ai_agent_versions_agent_id_fkey!inner(id, name, archived_at, published_version_id)",
    )
    .eq("credential_id", id)
    .eq("organization_id", activeOrg.orgId);

  if (linkErr) {
    return fail("internal_error", "Erro ao verificar uso da credential.", 500, { requestId });
  }

  type LinkedVersion = {
    id: string;
    agent_id: string;
    ai_agents:
      | { id: string; name: string; archived_at: string | null; published_version_id: string | null }
      | { id: string; name: string; archived_at: string | null; published_version_id: string | null }[]
      | null;
  };

  const linhas = (linked ?? []) as LinkedVersion[];
  const noAr = linhas.flatMap((row) => {
    const agent = Array.isArray(row.ai_agents) ? row.ai_agents[0] : row.ai_agents;
    return versaoSeguraAChave(row.id, agent ?? null) && agent ? [agent.name] : [];
  });

  if (noAr.length > 0) {
    const nomes = [...new Set(noAr)].join(", ");
    return fail(
      "credential_in_use",
      `Esta chave está no ar em ${nomes}. Abra o agente, escolha outra chave e o modelo, e clique em Publicar. A versão que já responde não se edita.`,
      409,
      { requestId },
    );
  }

  const soltas = linhas.map((row) => row.id);
  if (soltas.length > 0) {
    const { error: soltaErr } = await admin
      .from("ai_agent_versions")
      .update({ credential_id: null })
      .in("id", soltas)
      .eq("organization_id", activeOrg.orgId);
    if (soltaErr) {
      return fail(
        "credential_in_use",
        "Não consegui soltar esta chave das versões antigas do agente. Publique o agente com a outra chave e tente de novo.",
        409,
        { requestId },
      );
    }
  }

  const { error: delErr } = await admin
    .from("ai_provider_credentials")
    .delete()
    .eq("id", id)
    .eq("organization_id", activeOrg.orgId);

  if (delErr) {
    if (delErr.code === "23503") {
      return fail(
        "credential_in_use",
        "Credential referenciada (FK ON DELETE RESTRICT). Remova as versões antes.",
        409,
        { requestId },
      );
    }
    return fail("internal_error", "Erro ao deletar credential.", 500, { requestId });
  }

  await audit({
    action: "ai.credential_deleted",
    actorUserId: authUser.id,
    organizationId: activeOrg.orgId,
    resourceType: "ai_provider_credential",
    resourceId: id,
    requestId,
    metadata: { provider: cred.provider, label: cred.label, last4: cred.api_key_last4 },
  });

  return ok({ id, deleted: true }, { requestId });
}
