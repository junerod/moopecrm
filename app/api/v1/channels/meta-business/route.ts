/**
 * GET /api/v1/channels/meta-business — contas e campanhas da pessoa ligada.
 * DELETE desliga. O token não sai nesta resposta.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { apagarConexaoNegocio, lerConexaoNegocio } from "@/lib/channels/meta-business/conexao";
import { lerPainelDeAnuncios } from "@/lib/channels/meta-business/leitura";
import { configuracaoDoAppMeta } from "@/lib/channels/instagram/oauth";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function retornoDoApp(): string {
  const base = (env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  return `${base}/api/v1/channels/meta-business/oauth/callback`;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const conexao = await lerConexaoNegocio(admin, authz.org.orgId);
  if (!conexao) {
    return ok(
      { situacao: "sem_conexao", nome: null, retorno: retornoDoApp(), contas: [], campanhas: [] },
      { requestId },
    );
  }

  const app = configuracaoDoAppMeta();
  const lido = await lerPainelDeAnuncios({
    token: conexao.token,
    graphVersion: app?.graphVersion ?? "v22.0",
  });
  if (!lido.ok) {
    return ok(
      {
        situacao: lido.motivo,
        nome: conexao.nome,
        retorno: retornoDoApp(),
        detalhe: lido.detalhe ?? null,
        contas: [],
        campanhas: [],
      },
      { requestId },
    );
  }
  return ok(
    {
      situacao: "pronto",
      nome: conexao.nome,
      retorno: retornoDoApp(),
      detalhe: null,
      contas: lido.contas,
      campanhas: lido.campanhas,
    },
    { requestId },
  );
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!authz.ok) return authz.response;
  await apagarConexaoNegocio(createAdminClient(), authz.org.orgId);
  return ok({ situacao: "sem_conexao" }, { requestId });
}
