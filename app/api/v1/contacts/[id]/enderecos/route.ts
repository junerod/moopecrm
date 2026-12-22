/**
 * Endereços da ficha. Todos os campos são opcionais.
 * A empresa vem da sessão, nunca do body.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { gravarEnderecos, listarEnderecos } from "@/lib/crm/ficha-store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function respostaDeFalha(
  motivo: string,
  requestId: string,
): Response {
  if (motivo === "invalido") {
    return fail("invalid_request", "Confira o endereço e tente de novo.", 400, { requestId });
  }
  if (motivo === "anonimo") {
    return fail("lgpd_anonymization_irreversible", "Contato anonimizado.", 403, { requestId });
  }
  if (motivo === "ausente") {
    return fail("not_found", "Contato não encontrado.", 404, { requestId });
  }
  return fail("internal_error", "Não deu para gravar o endereço.", 500, { requestId });
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("viewer", {
    requestId,
    resource: "contacts",
    modulo: "contatos",
    nivel: "consulta",
  });
  if (!authz.ok) return authz.response;
  const lista = await listarEnderecos(createAdminClient(), authz.org.orgId, id);
  if (!lista.ok) return respostaDeFalha(lista.motivo, requestId);
  return ok({ itens: lista.itens }, { requestId });
}

export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("agent", {
    requestId,
    resource: "contacts",
    modulo: "contatos",
    nivel: "opera",
  });
  if (!authz.ok) return authz.response;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("invalid_request", "JSON inválido.", 400, { requestId });
  }
  const salvo = await gravarEnderecos(createAdminClient(), authz.org.orgId, id, body);
  if (!salvo.ok) return respostaDeFalha(salvo.motivo, requestId);
  await audit({
    action: "ficha.endereco_salvo",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "contact",
    resourceId: id,
    requestId,
    metadata: { papeis: salvo.itens.map((item) => item.papel) },
  });
  return ok({ itens: salvo.itens }, { requestId });
}
