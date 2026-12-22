/**
 * Catálogo da casa. Leitura para quem vê a empresa.
 * Escrita só com o módulo ligado.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { itemDeCatalogoSchema } from "@/lib/catalogo/item";
import { criarItem, listarItens } from "@/lib/catalogo/store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "catalogo", modulo: "catalogo", nivel: "consulta" });
  if (!authz.ok) return authz.response;
  const lista = await listarItens(createAdminClient(), authz.org.orgId);
  if (!lista.ok) {
    return fail("internal_error", "Não deu para ler o catálogo.", 500, { requestId });
  }
  return ok({ ligado: lista.ligado, itens: lista.itens }, { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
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
  const criado = await criarItem(createAdminClient(), authz.org.orgId, parsed.data);
  if (!criado.ok) {
    if (criado.motivo === "desligado") {
      return fail("state_conflict", "Ligue o catálogo em Módulos para cadastrar.", 409, { requestId });
    }
    return fail("internal_error", "Não deu para guardar o item.", 500, { requestId });
  }
  await audit({
    action: "catalogo.item_salvo",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "catalog_item",
    resourceId: criado.item.id,
    requestId,
    metadata: { kind: criado.item.kind, price_mode: criado.item.price_mode },
  });
  return ok({ item: criado.item }, { status: 201, requestId });
}
