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
import { carregarSnapshotDaHome } from "@/lib/home/snapshot";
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
    return ok(snap, { requestId });
  } catch (err) {
    return fail(
      "internal_error",
      err instanceof Error ? err.message : "Falha ao carregar a Home.",
      500,
      { requestId },
    );
  }
}
