import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { audit } from "@/lib/audit";
import { nomesDeCookieDoLogout } from "@/lib/auth/cookies-do-logout";
import { env } from "@/lib/env";
import { cookieSecure } from "@/lib/supabase/cookie-secure";
import { createClient } from "@/lib/supabase/server";

/**
 * Saída da conta. Rota pública de propósito: se a sessão já caiu, o proxy
 * não pode interceptar este pedido e devolver um redirect que a action
 * trata como erro. Qualquer falha ainda termina em /login.
 */
async function responder(request: Request): Promise<NextResponse> {
  const escopo = new URL(request.url).searchParams.get("escopo") === "todos" ? "global" : "local";
  try {
    const supabase = await createClient();
    let userId: string | null = null;
    try {
      const { data } = await supabase.auth.getUser();
      userId = data.user?.id ?? null;
    } catch {
      userId = null;
    }
    try {
      await supabase.auth.signOut(escopo === "global" ? { scope: "global" } : undefined);
    } catch {
      // refresh já inválido: não há sessão para revogar
    }
    if (userId) {
      await audit({
        action: "auth.logout",
        actorUserId: userId,
        requestId: request.headers.get("x-request-id"),
        ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
        userAgent: request.headers.get("user-agent"),
        metadata: escopo === "global" ? { scope: "global" } : {},
      });
    }
  } catch {
    // abrir o cliente já falhou — a resposta abaixo ainda sai
  }

  // NUNCA usar request.url aqui: o processo escuta em 0.0.0.0:3666, e o
  // Next entrega esse bind como origem. O navegador seguiria para um
  // endereço que só existe dentro da VPS.
  const res = NextResponse.redirect(new URL("/login", env.NEXT_PUBLIC_APP_URL), 303);
  try {
    let nomes = nomesDeCookieDoLogout([]);
    try {
      const store = await cookies();
      nomes = nomesDeCookieDoLogout(store.getAll().map((c) => c.name));
    } catch {
      // lista vazia: ainda expira os nomes conhecidos
    }
    let secure = false;
    try {
      secure = cookieSecure();
    } catch {
      secure = false;
    }
    for (const nome of nomes) {
      res.cookies.set(nome, "", {
        path: "/",
        maxAge: 0,
        httpOnly: true,
        sameSite: "strict",
        secure,
      });
    }
  } catch {
    // expirar cookie falhou: o redirect para o login segue
  }
  return res;
}

export function GET(request: Request): Promise<NextResponse> {
  return responder(request);
}

export function POST(request: Request): Promise<NextResponse> {
  return responder(request);
}
