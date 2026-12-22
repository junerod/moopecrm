/**
 * GET /api/v1/team/acesso
 * O retrato de acesso de quem está logado. O menu usa isto para esconder o que a pessoa não vê.
 */
import { randomUUID } from "node:crypto";

import { ok, fail } from "@/lib/api/wrappers";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "team_access" });
  if (!authz.ok) return authz.response;

  try {
    const retrato = await lerAcesso(createAdminClient(), authz.org.orgId, authz.user.id);
    return ok(retrato, { requestId });
  } catch {
    return fail("internal_error", "Não consegui ler o acesso.", 500, { requestId });
  }
}
