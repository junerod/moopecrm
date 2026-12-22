/**
 * Proposta comercial da ficha.
 * Criar preenche o que a ficha já tem. Não envia mensagem.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { propostaSchema } from "@/lib/crm/ficha";
import { criarProposta, listarPropostas } from "@/lib/crm/ficha-store";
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
  const lista = await listarPropostas(createAdminClient(), authz.org.orgId, id);
  if (!lista.ok) {
    const status = lista.motivo === "ausente" ? 404 : 500;
    return fail(status === 404 ? "not_found" : "internal_error", "Não deu para ler as propostas.", status, {
      requestId,
    });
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
  let bruto: unknown;
  try {
    bruto = await req.json();
  } catch {
    bruto = {};
  }
  const parsed = propostaSchema.safeParse(bruto);
  if (!parsed.success) {
    return fail("invalid_request", "Confira a proposta e tente de novo.", 400, { requestId });
  }
  const pessoa = (bruto as { pessoa?: { nome?: string; telefone?: string; email?: string } }).pessoa;
  const criada = await criarProposta(createAdminClient(), authz.org.orgId, id, {
    templateId: parsed.data.template_id,
    titulo: parsed.data.titulo,
    corpo: parsed.data.corpo,
    itens: parsed.data.itens,
    pessoa: {
      nome: pessoa?.nome,
      telefone: pessoa?.telefone,
      email: pessoa?.email,
    },
  });
  if (!criada.ok) {
    if (criada.motivo === "anonimo") {
      return fail("lgpd_anonymization_irreversible", "Contato anonimizado.", 403, { requestId });
    }
    if (criada.motivo === "modelo") {
      return fail("not_found", "Modelo não encontrado.", 404, { requestId });
    }
    if (criada.motivo === "ausente") {
      return fail("not_found", "Contato não encontrado.", 404, { requestId });
    }
    return fail("internal_error", "Não deu para abrir a proposta.", 500, { requestId });
  }
  await audit({
    action: "ficha.proposta_salva",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "contact_proposal",
    resourceId: (criada.item as { id: string }).id,
    requestId,
    metadata: { contact_id: id },
  });
  return ok({ item: criada.item }, { status: 201, requestId });
}
