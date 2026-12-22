/**
 * GET /api/v1/home/snapshot — agrega fontes existentes da Home.
 *
 * Agent recebe só personal + funil próprio.
 * Manager/admin recebe team / commercial / campaigns.
 * organization_id vem do cookie, nunca do body.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { isServiceRoleConfigured } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { podeVerModulo, type RetratoDeAcesso } from "@/lib/auth/acesso";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import type { Role } from "@/lib/auth/types";
import { carregarSnapshotDaHome } from "@/lib/home/snapshot";
import type { SnapshotDaHome } from "@/lib/home/tipos";
import { ehPeriodoDoGestor, janelaDoIntervalo } from "@/lib/supervisao/periodo";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "home" });
  if (!authz.ok) return authz.response;

  const raw = req.nextUrl.searchParams.get("periodo") ?? "7d";
  const periodo = ehPeriodoDoGestor(raw) ? raw : "7d";
  const de = req.nextUrl.searchParams.get("de");
  const ate = req.nextUrl.searchParams.get("ate");
  if (periodo === "intervalo") {
    const janela = janelaDoIntervalo(de, ate);
    if ("erro" in janela) return fail("validation_failed", janela.erro, 422, { requestId });
  }

  const supabase = await createClient();
  const admin = isServiceRoleConfigured() ? createAdminClient() : null;

  try {
    const snap = await carregarSnapshotDaHome(supabase, {
      organizationId: authz.org.orgId,
      userId: authz.user.id,
      role: authz.org.role,
      periodo,
      de,
      ate,
      admin,
    });
    const retrato = admin ? await lerAcesso(admin, authz.org.orgId, authz.user.id) : null;
    return ok(recortarSnapshot(snap, retrato, authz.org.role, authz.user.is_platform_admin), { requestId });
  } catch (err) {
    return fail(
      "internal_error",
      err instanceof Error ? err.message : "Falha ao carregar a Home.",
      500,
      { requestId },
    );
  }
}

function recortarSnapshot(
  snap: SnapshotDaHome,
  retrato: RetratoDeAcesso | null,
  role: Role,
  platformAdmin: boolean,
): SnapshotDaHome {
  const ve = (modulo: "atendimento" | "funis" | "agenda" | "radar" | "campanhas") =>
    podeVerModulo(retrato, modulo, { platformAdmin, role, minRole: "viewer" });
  const personal = { ...snap.personal };
  if (!ve("agenda")) {
    personal.atrasadas = 0;
    personal.hoje = 0;
    personal.acoes = [];
    personal.compromissos = [];
  }
  if (!ve("funis")) personal.quentes_sem_acao = 0;
  if (!ve("atendimento")) personal.conversas_minhas = 0;
  return {
    ...snap,
    personal,
    team: ve("atendimento") ? snap.team : snap.team ? { ...snap.team, fila: 0, conversas_abertas: 0, pessoas: [] } : null,
    commercial:
      snap.commercial && !ve("radar") ? { ...snap.commercial, paradas: 0 } : snap.commercial,
    funnel: ve("funis") ? snap.funnel : [],
    campaigns: ve("campanhas") ? snap.campaigns : null,
    movimentacoes_funil: ve("funis") ? snap.movimentacoes_funil : [],
  };
}
