/**
 * PATCH /api/v1/team/[user_id]/ficha
 * Nome, telefone, cargo e endereço desta pessoa nesta empresa.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { ApiError } from "@/lib/api/types";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { fichaDoMembroSchema, validateRequest } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ user_id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { user_id: userId } = await params;
  const authz = await requireRole("admin", { requestId, resource: "team", concessao: "team.manage" });
  if (!authz.ok) return authz.response;

  let input;
  try {
    input = await validateRequest(fichaDoMembroSchema, req);
  } catch (err) {
    if (err instanceof ApiError) {
      return fail(err.code, err.message, err.status, {
        details: err.details as Record<string, unknown> | undefined,
        requestId,
      });
    }
    throw err;
  }

  const admin = createAdminClient();
  const { data: membro } = await admin
    .from("user_organizations")
    .select("id")
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .maybeSingle();
  if (!membro) return fail("not_found", "Esta pessoa não está na empresa.", 404, { requestId });

  const { error } = await admin
    .from("user_organizations")
    .update({
      display_name: input.full_name,
      phone: input.phone,
      job_title: input.job_title,
      address: input.address ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", membro.id)
    .eq("organization_id", authz.org.orgId);
  if (error) return fail("internal_error", error.message, 500, { requestId });

  void audit({
    action: "member.profile_changed",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "membership",
    resourceId: userId,
    requestId,
    metadata: { job_title: input.job_title },
  });

  return ok(
    {
      user_id: userId,
      full_name: input.full_name,
      phone: input.phone,
      job_title: input.job_title,
      address: input.address ?? null,
    },
    { requestId },
  );
}
