/**
 * Interruptor do catálogo. Nasce desligado. Cobrança não tem interruptor:
 * esta rota não emite boleto nem PIX.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { gravarModulo, lerModulo } from "@/lib/catalogo/store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const patchSchema = z.object({ catalogo: z.boolean() });

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "modulos" });
  if (!authz.ok) return authz.response;
  const ligado = await lerModulo(createAdminClient(), authz.org.orgId);
  return ok({ catalogo: ligado, cobranca: false }, { requestId });
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "modulos" });
  if (!authz.ok) return authz.response;
  let bruto: unknown;
  try {
    bruto = await req.json();
  } catch {
    return fail("invalid_request", "JSON inválido.", 400, { requestId });
  }
  const parsed = patchSchema.safeParse(bruto);
  if (!parsed.success) {
    return fail("invalid_request", "Diga se o catálogo fica ligado ou desligado.", 400, { requestId });
  }
  const gravou = await gravarModulo(createAdminClient(), authz.org.orgId, parsed.data.catalogo);
  if (!gravou) return fail("internal_error", "Não deu para gravar o módulo.", 500, { requestId });
  await audit({
    action: "modulos.catalogo_alterado",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "organization",
    resourceId: authz.org.orgId,
    requestId,
    metadata: { catalogo: parsed.data.catalogo },
  });
  return ok({ catalogo: parsed.data.catalogo, cobranca: false }, { requestId });
}
