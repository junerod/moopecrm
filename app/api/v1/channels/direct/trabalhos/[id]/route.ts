/**
 * Aprovar, recusar ou publicar um rascunho.
 * Publicar exige status aprovado e uma imagem https.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { decidirTrabalho, publicarTrabalhoAprovado } from "@/lib/channels/direct";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  acao: z.enum(["aprovar", "recusar", "publicar"]),
  imagem_url: z.string().max(2000).optional(),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return fail("invalid_request", "Rascunho inválido.", 422, { requestId });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("invalid_request", "Dados inválidos.", 422, { requestId });

  const admin = createAdminClient();
  if (parsed.data.acao === "publicar") {
    const publicado = await publicarTrabalhoAprovado(admin, {
      organizationId: authz.org.orgId,
      id,
      imagemUrl: parsed.data.imagem_url ?? "",
    });
    if (!publicado.ok) return fail("invalid_request", publicado.motivo, 422, { requestId });
    await audit({
      action: "presenca.trabalho_decidido",
      organizationId: authz.org.orgId,
      actorUserId: authz.user.id,
      resourceType: "instagram_trabalhos",
      resourceId: id,
      requestId,
      metadata: { acao: "publicar" },
    });
    return ok({ id: publicado.id }, { requestId });
  }

  const decidido = await decidirTrabalho(admin, {
    organizationId: authz.org.orgId,
    id,
    status: parsed.data.acao === "aprovar" ? "aprovado" : "recusado",
  });
  if (!decidido.ok) return fail("invalid_request", decidido.detalhe, 422, { requestId });
  await audit({
    action: "presenca.trabalho_decidido",
    organizationId: authz.org.orgId,
    actorUserId: authz.user.id,
    resourceType: "instagram_trabalhos",
    resourceId: id,
    requestId,
    metadata: { acao: parsed.data.acao },
  });
  return ok({ id }, { requestId });
}
