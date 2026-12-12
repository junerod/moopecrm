/**
 * GET /api/v1/channels/meta-business/oauth/callback — a volta do Facebook.
 *
 * Cifra o token e guarda na organização. Erro volta para a aba Anúncios.
 */
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { audit } from "@/lib/audit";
import { loadAuthUser } from "@/lib/auth/server";
import { verificarEstadoInstagram } from "@/lib/channels/instagram/oauth-estado";
import { configuracaoDoAppFacebook } from "@/lib/channels/instagram/oauth";
import { gravarConexaoNegocio } from "@/lib/channels/meta-business/conexao";
import { COOKIE_DO_RETORNO_NEGOCIO, trocarCodigoPorNegocio } from "@/lib/channels/meta-business/oauth";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function voltar(qs: string): NextResponse {
  const base = env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const res = NextResponse.redirect(new URL(`/app/instagram?aba=anuncios&${qs}`, base));
  res.cookies.delete(COOKIE_DO_RETORNO_NEGOCIO);
  return res;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const params = req.nextUrl.searchParams;
  if (params.get("error") || params.get("error_reason") === "user_denied") {
    return voltar("negocio=erro&motivo=cancelado");
  }

  const app = configuracaoDoAppFacebook();
  if (!app) return voltar("negocio=erro&motivo=app_facebook_ausente");

  let estado;
  try {
    estado = verificarEstadoInstagram(params.get("state"), {
      segredo: env.INTERNAL_SECRET,
      agora: new Date(),
    });
  } catch {
    return voltar("negocio=erro&motivo=segredo_indisponivel");
  }
  if (!estado) return voltar("negocio=erro&motivo=state_invalido");

  const cookie = req.cookies.get(COOKIE_DO_RETORNO_NEGOCIO)?.value;
  const mesmoNavegador = Boolean(cookie && cookie === params.get("state"));
  const user = await loadAuthUser();
  if (user && user.id !== estado.userId) return voltar("negocio=erro&motivo=sessao");
  if (!user && !mesmoNavegador) return voltar("negocio=erro&motivo=sessao");

  const code = params.get("code")?.trim() ?? "";
  if (!code) return voltar("negocio=erro&motivo=codigo_ausente");

  const base = env.NEXT_PUBLIC_APP_URL || `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  const redirectUri = `${base.replace(/\/$/, "")}/api/v1/channels/meta-business/oauth/callback`;
  const pessoa = await trocarCodigoPorNegocio({ app, code, redirectUri });
  if ("erro" in pessoa) return voltar("negocio=erro&motivo=troca_falhou");

  const gravou = await gravarConexaoNegocio(createAdminClient(), {
    organizationId: estado.organizationId,
    token: pessoa.token,
    nome: pessoa.nome,
    userId: pessoa.userId,
  });
  if (!gravou) return voltar("negocio=erro&motivo=gravar");

  await audit({
    action: "channel.connected",
    organizationId: estado.organizationId,
    actorUserId: estado.userId,
    requestId,
    metadata: { provider: "meta_business", ok: true, via: "oauth" },
  });

  return voltar("negocio=ok");
}
