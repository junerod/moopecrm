/**
 * GET /api/v1/channels/direct/presenca — posts da conta conectada.
 *
 * Curtida e comentário vêm do post. Alcance de anúncio não entra.
 * Sem permissão a resposta explica, em vez de 500.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { contarPorMidia, lerPostsDaConta } from "@/lib/channels/direct";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const lidos = await lerPostsDaConta(admin, authz.org.orgId);
  if (!lidos.ok) {
    return ok(
      { situacao: lidos.motivo, detalhe: lidos.detalhe ?? null, nome: null, posts: [] },
      { requestId },
    );
  }

  const { data } = await admin
    .from("messages")
    .select("metadata")
    .eq("organization_id", authz.org.orgId)
    .eq("direction", "inbound")
    .order("sent_at", { ascending: false })
    .limit(500);
  const porPost = contarPorMidia(data ?? []);

  return ok(
    {
      situacao: "pronto",
      detalhe: null,
      nome: lidos.nome,
      posts: lidos.posts.map((p) => ({ ...p, conversas: porPost[p.id] ?? 0 })),
    },
    { requestId },
  );
}
