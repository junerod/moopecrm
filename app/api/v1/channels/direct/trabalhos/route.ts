/**
 * Rascunho de post e leitura de concorrente.
 * Criar não publica e não chama modelo.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { criarTrabalho, lerPostsDaConta, listarTrabalhos, montarCorpo } from "@/lib/channels/direct";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const criarSchema = z.object({
  kind: z.enum(["rascunho", "concorrente"]),
  corpo: z.string().max(8000).optional(),
  material: z.string().max(8000).optional(),
  colado: z.string().max(8000).optional(),
});

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;
  const lista = await listarTrabalhos(createAdminClient(), authz.org.orgId);
  if (!lista.ok) {
    return fail(
      "invalid_request",
      lista.ausente
        ? "Atualize esta instalação para guardar rascunhos."
        : "Não deu para ler os rascunhos.",
      lista.ausente ? 503 : 500,
      { requestId },
    );
  }
  return ok({ itens: lista.itens }, { requestId });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;

  const parsed = criarSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("invalid_request", "Dados inválidos.", 422, { requestId });

  const admin = createAdminClient();
  const lidos = await lerPostsDaConta(admin, authz.org.orgId);
  const nossos = lidos.ok ? lidos.posts : [];
  const montado = montarCorpo({ ...parsed.data, nossos });
  if ("erro" in montado) return fail("invalid_request", montado.erro, 422, { requestId });

  const criado = await criarTrabalho(admin, {
    organizationId: authz.org.orgId,
    userId: authz.user.id,
    kind: parsed.data.kind,
    titulo: montado.titulo,
    corpo: montado.corpo,
    contexto:
      parsed.data.kind === "concorrente"
        ? { colado: (parsed.data.colado ?? "").trim() }
        : { material: (parsed.data.material ?? "").trim() },
  });
  if (!criado.ok) {
    return fail(
      "invalid_request",
      criado.ausente
        ? "Atualize esta instalação para guardar rascunhos."
        : "Não deu para guardar.",
      criado.ausente ? 503 : 500,
      { requestId },
    );
  }

  await audit({
    action: "presenca.trabalho_criado",
    organizationId: authz.org.orgId,
    actorUserId: authz.user.id,
    resourceType: "instagram_trabalhos",
    resourceId: criado.id,
    requestId,
    metadata: { kind: parsed.data.kind },
  });

  return ok({ id: criado.id }, { status: 201, requestId });
}
