"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";
import { headers } from "next/headers";

export async function signOutEverywhere(): Promise<void> {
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
      await supabase.auth.signOut({ scope: "global" });
    } catch {
      // sessão já morta: não há o que revogar nos outros aparelhos
    }
    if (userId) {
      const hdrs = await headers();
      await audit({
        action: "auth.logout",
        actorUserId: userId,
        requestId: hdrs.get("x-request-id"),
        metadata: { scope: "global" },
      });
    }
  } catch {
    // segue para o login
  }
  redirect("/login");
}
