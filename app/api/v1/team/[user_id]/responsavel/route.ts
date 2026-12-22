/**
 * POST /api/v1/team/[user_id]/responsavel — passa a responsabilidade da empresa.
 * Só o admin da empresa. Quem recebe precisa estar ativo e com papel admin.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { retratoDeAssentos } from "@/lib/auth/ler-concessoes";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ user_id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { user_id: userId } = await params;
  const authz = await requireRole("admin", { requestId, resource: "team" });
  if (!authz.ok) return authz.response;
  if (authz.org.role !== "admin" && !authz.user.is_platform_admin) {
    return fail("forbidden_role", "Só o admin da empresa troca o responsável.", 403, { requestId });
  }

  const admin = createAdminClient();
  const assentos = await retratoDeAssentos(admin, authz.org.orgId);
  if (!assentos) {
    return fail("internal_error", "Não consegui ler o responsável desta empresa.", 500, { requestId });
  }
  if (assentos.responsavelUserId === userId) {
    return fail("state_conflict", "Esta pessoa já é o responsável.", 409, { requestId });
  }

  const { data: membro } = await admin
    .from("user_organizations")
    .select("user_id, role")
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .maybeSingle();
  if (!membro) return fail("not_found", "Esta pessoa não está na empresa.", 404, { requestId });
  if (membro.role !== "admin") {
    return fail("state_conflict", "O responsável precisa ser admin da empresa.", 409, { requestId });
  }

  const { error } = await admin
    .from("organizations")
    .update({ responsavel_user_id: userId, updated_at: new Date().toISOString() })
    .eq("id", authz.org.orgId);
  if (error) return fail("internal_error", error.message, 500, { requestId });

  await admin
    .from("member_access")
    .delete()
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId);

  void audit({
    action: "member.responsavel_transferred",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "membership",
    resourceId: userId,
    requestId,
    metadata: { anterior: assentos.responsavelUserId },
  });

  return ok({ user_id: userId }, { requestId });
}
