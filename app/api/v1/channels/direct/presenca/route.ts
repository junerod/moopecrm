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
import { contarPorMidia, cursorSeguro, lerPostsDaConta } from "@/lib/channels/direct";
import { configuracaoDoAppMeta } from "@/lib/channels/instagram/oauth";
import { lerConexaoNegocio } from "@/lib/channels/meta-business/conexao";
import { listarMidiasTurbinadas } from "@/lib/channels/meta-business/leitura";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const lidos = await lerPostsDaConta(admin, authz.org.orgId, fetch, {
    cursor: cursorSeguro(req.nextUrl.searchParams.get("depois")),
  });
  if (!lidos.ok) {
    return ok(
      {
        situacao: lidos.motivo,
        detalhe: lidos.detalhe ?? null,
        nome: null,
        posts: [],
        proximo: null,
        seguidores: null,
        totalPosts: null,
      },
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
  let turbinados: string[] = [];
  try {
    const conexao = await lerConexaoNegocio(admin, authz.org.orgId);
    if (conexao) {
      turbinados = await listarMidiasTurbinadas({
        token: conexao.token,
        graphVersion: configuracaoDoAppMeta()?.graphVersion ?? "v22.0",
      });
    }
  } catch {
    turbinados = [];
  }
  const marcados = new Set(turbinados);

  return ok(
    {
      situacao: "pronto",
      detalhe: null,
      nome: lidos.nome,
      proximo: lidos.proximo,
      seguidores: lidos.seguidores,
      totalPosts: lidos.totalPosts,
      posts: lidos.posts.map((p) => ({
        ...p,
        conversas: porPost[p.id] ?? 0,
        turbinado: marcados.has(p.id),
      })),
    },
    { requestId },
  );
}
