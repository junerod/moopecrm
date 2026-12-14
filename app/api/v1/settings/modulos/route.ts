/**
 * Interruptores que nascem desligados. Cobrança não tem interruptor:
 * esta rota não emite boleto nem PIX.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { gravarInterruptor, lerModulos } from "@/lib/catalogo/store";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const patchSchema = z
  .object({
    catalogo: z.boolean().optional(),
    diagnostico: z.boolean().optional(),
  })
  .refine((v) => v.catalogo !== undefined || v.diagnostico !== undefined);

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "modulos" });
  if (!authz.ok) return authz.response;
  const atual = await lerModulos(createAdminClient(), authz.org.orgId);
  return ok({ ...atual, cobranca: false }, { requestId });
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
    return fail("invalid_request", "Diga qual módulo fica ligado ou desligado.", 400, { requestId });
  }
  const db = createAdminClient();
  const campos = [
    ["catalogo", "modulos.catalogo_alterado"],
    ["diagnostico", "modulos.diagnostico_alterado"],
  ] as const;
  for (const [chave, acao] of campos) {
    const valor = parsed.data[chave];
    if (valor === undefined) continue;
    const gravou = await gravarInterruptor(db, authz.org.orgId, chave, valor);
    if (!gravou) return fail("internal_error", "Não deu para gravar o módulo.", 500, { requestId });
    await audit({
      action: acao,
      actorUserId: authz.user.id,
      organizationId: authz.org.orgId,
      resourceType: "organization",
      resourceId: authz.org.orgId,
      requestId,
      metadata: { [chave]: valor },
    });
  }
  const atual = await lerModulos(db, authz.org.orgId);
  return ok({ ...atual, cobranca: false }, { requestId });
}
