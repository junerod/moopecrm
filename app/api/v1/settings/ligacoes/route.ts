/**
 * GET/PATCH /api/v1/settings/ligacoes — a abertura da ligação perdida.
 * O interruptor nasce desligado. Quem liga é gerente ou administrador.
 * O merge não apaga o resto de `organizations.settings`.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ABERTURA_LIGACAO, PACING_DEFAULTS } from "@/lib/agent-engine/pacing/defaults";
import { aberturaPatchSchema, lerAbertura } from "@/lib/inbox/abertura-ligacao";
import { ok, fail } from "@/lib/api/wrappers";
import { ApiError } from "@/lib/api/types";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { validateRequest } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function vista(settings: unknown) {
  const config = lerAbertura(settings);
  return {
    ligada: config.ligada,
    frases: config.frases,
    teto_por_hora: ABERTURA_LIGACAO.tetoPorHora,
    intervalo_minutos: ABERTURA_LIGACAO.intervaloMinimoMs / 60_000,
    janela_inicio: PACING_DEFAULTS.windowStartHour,
    janela_fim: PACING_DEFAULTS.windowEndHour,
  };
}

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "settings_ligacoes" });
  if (!authz.ok) return authz.response;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", authz.org.orgId)
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  return ok(vista(data?.settings), { requestId });
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "settings_ligacoes" });
  if (!authz.ok) return authz.response;

  let input;
  try {
    input = await validateRequest(aberturaPatchSchema, req);
  } catch (err) {
    if (err instanceof ApiError) {
      return fail(err.code, err.message, err.status, {
        details: err.details as Record<string, unknown> | undefined,
        requestId,
      });
    }
    throw err;
  }

  const supabase = createAdminClient();
  const { data: orgRow, error: readErr } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", authz.org.orgId)
    .maybeSingle();
  if (readErr) return fail("internal_error", readErr.message, 500, { requestId });

  const current = (orgRow?.settings as Record<string, unknown> | null) ?? {};
  const next = { ...current, ligacoes: { ligada: input.ligada, frases: input.frases } };
  const { error: updErr } = await supabase
    .from("organizations")
    .update({ settings: next })
    .eq("id", authz.org.orgId);
  if (updErr) return fail("internal_error", updErr.message, 500, { requestId });

  void audit({
    action: "ligacoes.abertura_configurada",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "organization",
    resourceId: authz.org.orgId,
    requestId,
    metadata: { ligada: input.ligada, frases: input.frases.length },
  });

  return ok(vista(next), { requestId });
}
