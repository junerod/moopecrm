/**
 * GET/PATCH /api/v1/settings/ciclo-sdr — comando opcional do ciclo SDR.
 * Merge não-destrutivo de `organizations.settings`. Padrão: desligado.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { ApiError } from "@/lib/api/types";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { cicloSdrLigado } from "@/lib/comercial/ciclo-sdr";
import { cicloSdrPatchSchema } from "@/lib/schemas/settings";
import { validateRequest } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function lerEstado(orgId: string) {
  const supabase = await createClient();
  const { data: orgRow, error } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();
  if (error) throw error;
  return { ligado: cicloSdrLigado(orgRow?.settings ?? null) };
}

export async function GET(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "settings_ciclo_sdr" });
  if (!authz.ok) return authz.response;
  try {
    return ok(await lerEstado(authz.org.orgId), { requestId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "falha ao ler o ciclo SDR";
    return fail("internal_error", message, 500, { requestId });
  }
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "settings_ciclo_sdr" });
  if (!authz.ok) return authz.response;

  let input;
  try {
    input = await validateRequest(cicloSdrPatchSchema, req);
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
  const cicloAtual =
    current.ciclo_sdr !== null && typeof current.ciclo_sdr === "object"
      ? (current.ciclo_sdr as Record<string, unknown>)
      : {};
  const next: Record<string, unknown> = {
    ...current,
    ciclo_sdr: { ...cicloAtual, ligado: input.ligado },
  };

  const { error: updErr } = await supabase
    .from("organizations")
    .update({ settings: next })
    .eq("id", authz.org.orgId);
  if (updErr) return fail("internal_error", updErr.message, 500, { requestId });

  void audit({
    action: "ciclo_sdr.config_changed",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "organization",
    resourceId: authz.org.orgId,
    requestId,
    metadata: { ligado: input.ligado },
  });

  try {
    return ok(await lerEstado(authz.org.orgId), { requestId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "salvo, mas a leitura falhou";
    return fail("internal_error", message, 500, { requestId });
  }
}
