/**
 * GET /api/v1/channels/direct/oauth/callback — a volta do consentimento.
 *
 * Troca o código pela conta profissional, cifra o token e grava a sessão.
 * Erro volta para Conexões. A autorização extra, quando passa, abre Instagram.
 */
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { loadAuthUser } from "@/lib/auth/server";
import {
  COOKIE_DO_RETORNO_INSTAGRAM,
  configuracaoDoAppMeta,
  assinarComentariosJuntoComMensagens,
  gravarSessaoDirect,
  trocarCodigoPorConta,
  verificarEstadoInstagram,
} from "@/lib/channels/direct";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function voltar(qs: string, paraPresenca = false): NextResponse {
  const base = env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const caminho = paraPresenca
    ? `/app/instagram?${qs}`
    : `/app/connections?aba=instagram&${qs}`;
  const res = NextResponse.redirect(new URL(caminho, base));
  res.cookies.delete(COOKIE_DO_RETORNO_INSTAGRAM);
  return res;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const params = req.nextUrl.searchParams;

  if (params.get("error") || params.get("error_reason") === "user_denied") {
    return voltar("erro=cancelado");
  }

  const app = configuracaoDoAppMeta();
  if (!app) return voltar("erro=app_nao_configurado");

  let estado;
  try {
    estado = verificarEstadoInstagram(params.get("state"), {
      segredo: env.INTERNAL_SECRET,
      agora: new Date(),
    });
  } catch {
    return voltar("erro=segredo_indisponivel");
  }
  if (!estado) return voltar("erro=state_invalido");

  const cookie = req.cookies.get(COOKIE_DO_RETORNO_INSTAGRAM)?.value;
  const mesmoNavegador = Boolean(cookie && cookie === params.get("state"));
  const user = await loadAuthUser();
  if (user && user.id !== estado.userId) return voltar("erro=sessao");
  if (!user && !mesmoNavegador) return voltar("erro=sessao");

  const code = params.get("code")?.trim() ?? "";
  if (!code) return voltar("erro=codigo_ausente");

  const base = env.NEXT_PUBLIC_APP_URL || `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  const redirectUri = `${base.replace(/\/$/, "")}/api/v1/channels/direct/oauth/callback`;

  const conta = await trocarCodigoPorConta({
    app,
    code,
    redirectUri,
    usernameEsperado: estado.contaEsperada,
  });
  if ("erro" in conta) {
    const codigo =
      conta.erro === "instagram_sem_pagina" || conta.erro === "conta_diferente"
        ? conta.erro
        : "troca_falhou";
    return voltar(`erro=${codigo}`);
  }

  const gravado = await gravarSessaoDirect(createAdminClient(), {
    organizationId: estado.organizationId,
    accountId: conta.accountId,
    username: conta.username,
    token: conta.token,
    userId: estado.userId,
    requestId,
  });
  if (gravado.error) return voltar("erro=gravar");

  let comentarios = true;
  if (estado.ampliar) {
    const extra = await assinarComentariosJuntoComMensagens({
      token: conta.token,
      accountId: conta.accountId,
    });
    comentarios = extra.ok;
  }

  await audit({
    action: "channel.connected",
    organizationId: estado.organizationId,
    actorUserId: estado.userId,
    requestId,
    metadata: { provider: "instagram", ok: true, via: "oauth" },
  });

  if (!estado.ampliar) return voltar("ok=1");
  return voltar(comentarios ? "ok=1" : "ok=1&comentarios=pendente", true);
}
