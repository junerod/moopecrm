/**
 * PDF fechado da proposta. Gerar guarda no R2. Baixar não reabre o texto.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { bytesDoPdf, fecharProposta } from "@/lib/crm/fechar-proposta";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; propostaId: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id, propostaId } = await ctx.params;
  const authz = await requireRole("agent", { requestId, resource: "contacts", modulo: "contatos", nivel: "opera" });
  if (!authz.ok) return authz.response;
  let pessoa: { nome?: string; telefone?: string; email?: string } = {};
  try {
    const bruto = (await req.json()) as { pessoa?: typeof pessoa };
    pessoa = bruto.pessoa ?? {};
  } catch {
    pessoa = {};
  }
  const fechou = await fecharProposta(createAdminClient(), authz.org.orgId, id, propostaId, pessoa);
  if (!fechou.ok) {
    if (fechou.motivo === "proposta") {
      return fail("not_found", "Proposta não encontrada.", 404, { requestId });
    }
    if (fechou.motivo === "ausente") {
      return fail("internal_error", "O repositório de arquivos não está configurado.", 503, { requestId });
    }
    if (fechou.motivo === "fechada") {
      return fail("state_conflict", "Esta proposta já foi marcada como enviada sem PDF.", 409, { requestId });
    }
    return fail("internal_error", "Não deu para fechar o PDF.", 500, { requestId });
  }
  await audit({
    action: "ficha.pdf_fechado",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "contact_proposal",
    resourceId: propostaId,
    requestId,
  });
  return ok({ fechado: true }, { requestId });
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string; propostaId: string }> },
): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const { id, propostaId } = await ctx.params;
  const authz = await requireRole("viewer", { requestId, resource: "contacts", modulo: "contatos", nivel: "consulta" });
  if (!authz.ok) return authz.response;
  const baixou = await bytesDoPdf(createAdminClient(), authz.org.orgId, id, propostaId);
  if (!baixou.ok) return fail("not_found", "Esta proposta ainda não tem PDF.", 404, { requestId });
  return new Response(Buffer.from(baixou.bytes), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="proposta.pdf"',
      "cache-control": "private, no-store",
      "x-request-id": requestId,
    },
  });
}
