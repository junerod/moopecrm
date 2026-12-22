import {
  ehModuloDeAcesso,
  ehNivelDeAcesso,
  type ModuloDeAcesso,
  type NivelDeAcesso,
  type RetratoDeAcesso,
} from "@/lib/auth/acesso";
import { responsavelUserId } from "@/lib/auth/assentos";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

const VAZIO: RetratoDeAcesso = {
  personalizado: false,
  responsavel: false,
  funilEscopo: "todos",
  niveis: {},
  modulosDaEmpresa: {},
  funis: [],
};

/**
 * Lê com service role e filtra a organização resolvida da sessão.
 * Se a migration ainda não chegou, devolve o retrato vazio: o papel de hoje segue.
 */
export async function lerAcesso(
  admin: Admin,
  orgId: string,
  userId: string,
): Promise<RetratoDeAcesso> {
  const [modulos, acesso, niveis, funis, membros, org] = await Promise.all([
    admin.from("organization_modules").select("module_key, enabled").eq("organization_id", orgId),
    admin
      .from("member_access")
      .select("personalizado, funil_escopo")
      .eq("organization_id", orgId)
      .eq("user_id", userId)
      .maybeSingle(),
    admin
      .from("member_module_access")
      .select("module_key, nivel")
      .eq("organization_id", orgId)
      .eq("user_id", userId),
    admin
      .from("user_pipeline_access")
      .select("pipeline_id, pode_ver, pode_atender")
      .eq("organization_id", orgId)
      .eq("user_id", userId),
    admin
      .from("user_organizations")
      .select("user_id, accepted_at, created_at")
      .eq("organization_id", orgId)
      .is("revoked_at", null),
    admin.from("organizations").select("responsavel_user_id").eq("id", orgId).maybeSingle(),
  ]);

  if (modulos.error || acesso.error || niveis.error || funis.error || membros.error) {
    return VAZIO;
  }

  const modulosDaEmpresa: RetratoDeAcesso["modulosDaEmpresa"] = {};
  for (const row of modulos.data ?? []) {
    if (ehModuloDeAcesso(row.module_key)) modulosDaEmpresa[row.module_key] = row.enabled;
  }

  const mapa: Partial<Record<ModuloDeAcesso, NivelDeAcesso>> = {};
  for (const row of niveis.data ?? []) {
    if (ehModuloDeAcesso(row.module_key) && ehNivelDeAcesso(row.nivel)) {
      mapa[row.module_key] = row.nivel;
    }
  }

  return {
    personalizado: acesso.data?.personalizado === true,
    responsavel:
      responsavelUserId(
        membros.data ?? [],
        org.error ? null : (org.data?.responsavel_user_id ?? null),
      ) === userId,
    funilEscopo: acesso.data?.funil_escopo === "escolhidos" ? "escolhidos" : "todos",
    niveis: mapa,
    modulosDaEmpresa,
    funis: (funis.data ?? []).map((row) => ({
      pipeline_id: row.pipeline_id,
      pode_ver: row.pode_ver,
      pode_atender: row.pode_atender,
    })),
  };
}

export async function cotasDaEmpresa(
  admin: Admin,
  orgId: string,
): Promise<{ assistant_limit: number; bot_limit: number; assistentes: number; bots: number } | null> {
  const [org, assistentes, bots] = await Promise.all([
    admin.from("organizations").select("assistant_limit, bot_limit").eq("id", orgId).maybeSingle(),
    admin
      .from("ai_agents")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .is("archived_at", null),
    admin
      .from("followup_flow_pointers")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId),
  ]);
  if (org.error || assistentes.error || bots.error || !org.data) return null;
  return {
    assistant_limit: org.data.assistant_limit ?? 5,
    bot_limit: org.data.bot_limit ?? 5,
    assistentes: assistentes.count ?? 0,
    bots: bots.count ?? 0,
  };
}
