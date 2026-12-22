/**
 * GET  /api/v1/team/assentos — quantos subusuários a empresa já usou.
 * O responsável não conta. Convite pendente conta.
 */
import { randomUUID } from "node:crypto";

import { ok, fail } from "@/lib/api/wrappers";
import { isServiceRoleConfigured } from "@/lib/audit";
import { ASSENTOS_PADRAO } from "@/lib/auth/assentos";
import { assistentesLigados, retratoDeAssentos } from "@/lib/auth/ler-concessoes";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "team" });
  if (!authz.ok) return authz.response;

  const ligados = await assistentesLigados(authz.org.orgId);
  if (!isServiceRoleConfigured()) {
    return ok(
      {
        limite: ASSENTOS_PADRAO,
        usados: 0,
        assistentes_habilitados: ligados,
        responsavel_user_id: null,
      },
      { requestId },
    );
  }

  const retrato = await retratoDeAssentos(createAdminClient(), authz.org.orgId);
  if (!retrato) {
    return fail("internal_error", "Não consegui contar os assentos.", 500, { requestId });
  }
  return ok(
    {
      limite: retrato.limite,
      usados: retrato.usados,
      assistentes_habilitados: ligados,
      responsavel_user_id: retrato.responsavelUserId,
    },
    { requestId },
  );
}
