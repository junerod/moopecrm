/**
 * Ajuste da proposta. Marcar enviada registra a decisão da pessoa.
 * Não chama WhatsApp.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { propostaSchema } from "@/lib/crm/ficha";
import { atualizarProposta } from "@/lib/crm/ficha-store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; propostaId: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id, propostaId } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "contacts", modulo: "contatos", nivel: "opera" });
  if (!authz.ok) return authz.response;
  let bruto: unknown;
  try {
    bruto = await req.json();
  } catch {
    return fail("invalid_request", "JSON inválido.", 400, { requestId });
  }
  const parsed = propostaSchema.safeParse(bruto);
  if (!parsed.success) {
    return fail("invalid_request", "Confira a proposta e tente de novo.", 400, { requestId });
  }
  const salva = await atualizarProposta(createAdminClient(), authz.org.orgId, id, propostaId, {
    titulo: parsed.data.titulo,
    corpo: parsed.data.corpo,
    status: parsed.data.status,
    itens: parsed.data.itens,
  });
  if (!salva.ok) {
    return fail(
      salva.motivo === "ausente" ? "not_found" : "internal_error",
      salva.motivo === "ausente" ? "Proposta não encontrada." : "Não deu para salvar a proposta.",
      salva.motivo === "ausente" ? 404 : 500,
      { requestId },
    );
  }
  await audit({
    action: "ficha.proposta_salva",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "contact_proposal",
    resourceId: propostaId,
    requestId,
    metadata: { contact_id: id, status: parsed.data.status ?? null },
  });
  return ok({ item: salva.item }, { requestId });
}
