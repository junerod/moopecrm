/**
 * Documentos da ficha. O arquivo vai para o R2 da instalação.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { guardarDocumento, listarDocumentos } from "@/lib/crm/documentos-store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("viewer", { requestId, resource: "contacts", modulo: "contatos", nivel: "consulta" });
  if (!authz.ok) return authz.response;
  const lista = await listarDocumentos(createAdminClient(), authz.org.orgId, id);
  if (!lista.ok) {
    if (lista.motivo === "ausente") return ok({ itens: [] }, { requestId });
    return fail("internal_error", "Não deu para ler os documentos.", 500, { requestId });
  }
  return ok({ itens: lista.itens }, { requestId });
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "contacts", modulo: "contatos", nivel: "opera" });
  if (!authz.ok) return authz.response;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("invalid_request", "Envie o arquivo no formulário.", 400, { requestId });
  }
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File)) {
    return fail("invalid_request", "Escolha um arquivo.", 400, { requestId });
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const salvo = await guardarDocumento(
    createAdminClient(),
    authz.org.orgId,
    id,
    arquivo.name,
    bytes,
    authz.user.id,
  );
  if (!salvo.ok) {
    const status = salvo.motivo === "invalido" ? 400 : salvo.motivo === "ausente" ? 503 : 500;
    return fail(status === 400 ? "invalid_request" : "internal_error", salvo.mensagem, status, {
      requestId,
    });
  }
  await audit({
    action: "ficha.documento_salvo",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "contact_document",
    resourceId: (salvo.item as { id: string }).id,
    requestId,
  });
  return ok({ item: salvo.item }, { status: 201, requestId });
}
