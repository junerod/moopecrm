import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { itemDeCatalogoSchema } from "@/lib/catalogo/item";
import { apagarItem, atualizarItem } from "@/lib/catalogo/store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "catalogo", modulo: "catalogo", nivel: "opera" });
  if (!authz.ok) return authz.response;
  let bruto: unknown;
  try {
    bruto = await req.json();
  } catch {
    return fail("invalid_request", "JSON inválido.", 400, { requestId });
  }
  const parsed = itemDeCatalogoSchema.safeParse(bruto);
  if (!parsed.success) {
    return fail("invalid_request", parsed.error.issues[0]?.message ?? "Confira o item.", 400, {
      requestId,
    });
  }
  const salvo = await atualizarItem(createAdminClient(), authz.org.orgId, id, parsed.data);
  if (!salvo.ok) {
    if (salvo.motivo === "desligado") {
      return fail("state_conflict", "Ligue o catálogo em Módulos para alterar.", 409, { requestId });
    }
    if (salvo.motivo === "ausente") return fail("not_found", "Item não encontrado.", 404, { requestId });
    return fail("internal_error", "Não deu para salvar o item.", 500, { requestId });
  }
  await audit({
    action: "catalogo.item_salvo",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "catalog_item",
    resourceId: id,
    requestId,
    metadata: { kind: salvo.item.kind, price_mode: salvo.item.price_mode },
  });
  return ok({ item: salvo.item }, { requestId });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "catalogo", modulo: "catalogo", nivel: "opera" });
  if (!authz.ok) return authz.response;
  const apagado = await apagarItem(createAdminClient(), authz.org.orgId, id);
  if (!apagado.ok) {
    if (apagado.motivo === "desligado") {
      return fail("state_conflict", "Ligue o catálogo em Módulos para apagar.", 409, { requestId });
    }
    if (apagado.motivo === "ausente") return fail("not_found", "Item não encontrado.", 404, { requestId });
    return fail("internal_error", "Não deu para apagar o item.", 500, { requestId });
  }
  await audit({
    action: "catalogo.item_apagado",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "catalog_item",
    resourceId: id,
    requestId,
  });
  return ok({ id }, { requestId });
}
