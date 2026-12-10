"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit";
import { loadAuthUser, resolveActiveOrg } from "@/lib/auth/server";
import { comChecklistEncerrado } from "@/lib/negocio/estado";
import { createAdminClient } from "@/lib/supabase/admin";

export type ResultadoDoEncerramento = { ok: true } | { ok: false; erro: string };

/**
 * O gestor encerra o aviso de configuração sem cumprir o item que não quer
 * (convidar equipe, por exemplo). O aviso some. A tela de Equipe continua lá.
 *
 * Service role porque a policy de escrita em organizations não deixa o admin
 * do tenant gravar. O id vem da sessão, nunca do corpo.
 */
export async function encerrarChecklist(): Promise<ResultadoDoEncerramento> {
  const user = await loadAuthUser();
  if (!user) return { ok: false, erro: "Sua sessão expirou. Entre de novo." };
  const org = await resolveActiveOrg(user);
  if (!org) return { ok: false, erro: "Nenhuma empresa ativa." };
  if (org.role !== "admin" && org.role !== "manager") {
    return { ok: false, erro: "Só quem administra o escritório encerra a configuração." };
  }

  const admin = createAdminClient();
  const { data: atual, error: erroLeitura } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", org.orgId)
    .maybeSingle();
  if (erroLeitura) return { ok: false, erro: "Não consegui ler a configuração agora." };

  const { error } = await admin
    .from("organizations")
    .update({ settings: comChecklistEncerrado(atual?.settings) })
    .eq("id", org.orgId);
  if (error) return { ok: false, erro: "Não consegui encerrar a configuração agora." };

  await audit({
    action: "onboarding.checklist_encerrado",
    actorUserId: user.id,
    organizationId: org.orgId,
    resourceType: "organization",
    resourceId: org.orgId,
  });

  revalidatePath("/app/inicio");
  return { ok: true };
}
