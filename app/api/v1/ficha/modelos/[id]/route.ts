/**
 * Apaga um modelo da empresa. Propostas já abertas ficam, sem o ponteiro.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { apagarModelo } from "@/lib/crm/ficha-store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  const apagado = await apagarModelo(createAdminClient(), authz.org.orgId, id);
  if (!apagado.ok) {
    return fail("internal_error", "Não deu para apagar o modelo.", 500, { requestId });
  }
  await audit({
    action: "ficha.modelo_apagado",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "proposal_template",
    resourceId: id,
    requestId,
  });
  return ok({ id }, { requestId });
}
