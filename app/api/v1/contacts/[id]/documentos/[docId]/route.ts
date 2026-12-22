/**
 * Baixa ou apaga um documento da ficha. A empresa vem da sessão.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { apagarDocumento, baixarDocumento } from "@/lib/crm/documentos-store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; docId: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id, docId } = await ctx.params;
  const authz = await requireRole("viewer", { requestId, resource: "contacts", modulo: "contatos", nivel: "consulta" });
  if (!authz.ok) return authz.response;
  const baixou = await baixarDocumento(createAdminClient(), authz.org.orgId, id, docId);
  if (!baixou.ok) return fail("not_found", "Documento não encontrado.", 404, { requestId });
  return new Response(Buffer.from(baixou.bytes), {
    status: 200,
    headers: {
      "content-type": baixou.mime,
      "content-disposition": `attachment; filename="${baixou.title.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
      "x-request-id": requestId,
    },
  });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; docId: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id, docId } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "contacts", modulo: "contatos", nivel: "opera" });
  if (!authz.ok) return authz.response;
  const apagou = await apagarDocumento(createAdminClient(), authz.org.orgId, id, docId);
  if (!apagou.ok) return fail("not_found", "Documento não encontrado.", 404, { requestId });
  await audit({
    action: "ficha.documento_apagado",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "contact_document",
    resourceId: docId,
    requestId,
  });
  return new Response(null, { status: 204, headers: { "x-request-id": requestId } });
}
