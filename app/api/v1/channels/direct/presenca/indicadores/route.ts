/**
 * GET /api/v1/channels/direct/presenca/indicadores?midia=
 * Alcance e salvos do post. Se a Meta não mandar, o número fica vazio.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { lerIndicadoresDaMidia } from "@/lib/channels/direct";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;

  const lidos = await lerIndicadoresDaMidia(
    createAdminClient(),
    authz.org.orgId,
    req.nextUrl.searchParams.get("midia")?.trim() ?? "",
  );
  if (!lidos.ok) {
    return ok(
      { situacao: lidos.motivo, detalhe: lidos.detalhe ?? null, alcance: null, salvos: null },
      { requestId },
    );
  }
  return ok(
    { situacao: "pronto", detalhe: null, alcance: lidos.alcance, salvos: lidos.salvos },
    { requestId },
  );
}
