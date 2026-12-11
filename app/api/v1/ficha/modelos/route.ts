/**
 * Modelos de proposta da empresa. A equipe escolhe um e abre para ajustar.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { modeloSchema } from "@/lib/crm/ficha";
import { criarModelo, listarModelos } from "@/lib/crm/ficha-store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  const lista = await listarModelos(createAdminClient(), authz.org.orgId);
  if (!lista.ok) {
    return fail("internal_error", "Não deu para ler os modelos.", 500, { requestId });
  }
  return ok({ itens: lista.itens }, { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  let bruto: unknown;
  try {
    bruto = await req.json();
  } catch {
    return fail("invalid_request", "JSON inválido.", 400, { requestId });
  }
  const parsed = modeloSchema.safeParse(bruto);
  if (!parsed.success) {
    return fail("invalid_request", "Dê um nome ao modelo.", 400, { requestId });
  }
  const criado = await criarModelo(
    createAdminClient(),
    authz.org.orgId,
    parsed.data.nome,
    parsed.data.corpo,
  );
  if (!criado.ok) {
    return fail("internal_error", "Não deu para guardar o modelo.", 500, { requestId });
  }
  await audit({
    action: "ficha.modelo_salvo",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "proposal_template",
    resourceId: (criado.item as { id: string }).id,
    requestId,
  });
  return ok({ item: criado.item }, { status: 201, requestId });
}
