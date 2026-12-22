/**
 * GET /api/v1/team/concessoes — o que foi delegado a quem está logado.
 * Qualquer membro lê as próprias. Sem linha, a lista vem vazia e o papel segue valendo.
 */
import { randomUUID } from "node:crypto";

import { ok, fail } from "@/lib/api/wrappers";
import { lerConcessoes } from "@/lib/auth/ler-concessoes";
import { requireRole } from "@/lib/auth/require-role";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "member_grants" });
  if (!authz.ok) return authz.response;

  try {
    const capabilities = await lerConcessoes(authz.org.orgId, authz.user.id);
    return ok({ capabilities }, { requestId });
  } catch (err) {
    return fail("internal_error", err instanceof Error ? err.message : "Falha ao ler permissões.", 500, {
      requestId,
    });
  }
}
