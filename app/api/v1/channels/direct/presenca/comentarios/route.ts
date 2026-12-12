/**
 * GET /api/v1/channels/direct/presenca/comentarios?midia=
 * Respostas do post. Quem curtiu a Meta não entrega.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { lerComentariosDaMidia, responderComentario } from "@/lib/channels/direct";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;

  const lidos = await lerComentariosDaMidia(
    createAdminClient(),
    authz.org.orgId,
    req.nextUrl.searchParams.get("midia")?.trim() ?? "",
  );
  if (!lidos.ok) {
    return ok(
      { situacao: lidos.motivo, detalhe: lidos.detalhe ?? null, comentarios: [] },
      { requestId },
    );
  }
  return ok({ situacao: "pronto", detalhe: null, comentarios: lidos.comentarios }, { requestId });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;
  const body = (await req.json().catch(() => ({}))) as { comentario?: unknown; texto?: unknown };
  const enviado = await responderComentario(
    createAdminClient(),
    authz.org.orgId,
    typeof body.comentario === "string" ? body.comentario.trim() : "",
    typeof body.texto === "string" ? body.texto : "",
  );
  if (!enviado.ok) {
    return ok({ situacao: enviado.motivo, detalhe: enviado.detalhe ?? null }, { requestId });
  }
  return ok({ situacao: "pronto", detalhe: null }, { requestId });
}
