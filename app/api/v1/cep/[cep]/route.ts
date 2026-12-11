/**
 * Sugestão de endereço a partir do CEP. Número e complemento não vêm da consulta.
 * Rede fora do ar devolve encontrado: false. A ficha segue sem ela.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { consultarCep } from "@/lib/crm/cep";
import { cepCompleto, soDigitosCep } from "@/lib/crm/ficha";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ cep: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  const { cep } = await ctx.params;
  const digitos = soDigitosCep(cep);
  if (!cepCompleto(digitos)) {
    return fail("invalid_request", "CEP precisa de 8 dígitos.", 400, { requestId });
  }
  const sugestao = await consultarCep(digitos);
  return ok({ encontrado: sugestao !== null, sugestao }, { requestId });
}
