"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";
import { IMPERSONATE_COOKIE_NAME } from "@/lib/impersonate/cookie";

export async function signOut(): Promise<void> {
  // Quem clica em Sair vai para /sair. Esta action fica para quem ainda a
  // chama: falha de sessão não pode escapar — o destino é o login.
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
      await supabase.auth.signOut();
    } catch {
      // refresh já inválido
    }
    try {
      const store = await cookies();
      store.delete("active_org");
      store.delete(IMPERSONATE_COOKIE_NAME);
    } catch {
      // cookie já sumiu
    }
    if (userId) {
      const hdrs = await headers();
      await audit({
        action: "auth.logout",
        actorUserId: userId,
        requestId: hdrs.get("x-request-id"),
        ip: hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
        userAgent: hdrs.get("user-agent") ?? null,
      });
    }
  } catch {
    // qualquer falha ainda cai no redirect
  }
  redirect("/login");
}
