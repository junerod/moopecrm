/**
 * GET /api/v1/channels/meta-business/oauth — começa o login do Facebook.
 */
import { NextResponse, type NextRequest } from "next/server";

import { requireRole } from "@/lib/auth/require-role";
import { emitirEstadoInstagram } from "@/lib/channels/instagram/oauth-estado";
import { configuracaoDoAppFacebook } from "@/lib/channels/instagram/oauth";
import { COOKIE_DO_RETORNO_NEGOCIO, montarUrlDoNegocio } from "@/lib/channels/meta-business/oauth";
import { env } from "@/lib/env";
import { cookieSecure } from "@/lib/supabase/cookie-secure";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function voltar(codigo: string): NextResponse {
  const base = env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return NextResponse.redirect(new URL(`/app/instagram?aba=anuncios&negocio=erro&motivo=${codigo}`, base));
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? undefined;
  const autorizado = await requireRole("admin", { requestId, resource: "channel_sessions" });
  if (!autorizado.ok) return autorizado.response;

  const app = configuracaoDoAppFacebook();
  if (!app) return voltar("app_facebook_ausente");

  const base = env.NEXT_PUBLIC_APP_URL || `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  const redirectUri = `${base.replace(/\/$/, "")}/api/v1/channels/meta-business/oauth/callback`;

  let state: string;
  try {
    state = emitirEstadoInstagram(
      { organizationId: autorizado.org.orgId, userId: autorizado.user.id },
      { segredo: env.INTERNAL_SECRET, agora: new Date() },
    );
  } catch {
    return voltar("segredo_indisponivel");
  }

  const destino = NextResponse.redirect(montarUrlDoNegocio({ app, redirectUri, state }));
  destino.cookies.set(COOKIE_DO_RETORNO_NEGOCIO, state, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60,
  });
  return destino;
}
