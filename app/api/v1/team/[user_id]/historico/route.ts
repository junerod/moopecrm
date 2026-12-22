/**
 * GET /api/v1/team/[user_id]/historico — o que mudou nesta pessoa.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const ACOES = [
  "member.invited",
  "member.accepted",
  "member.role_changed",
  "member.revoked",
  "member.grants_changed",
  "member.access_changed",
  "member.profile_changed",
  "member.invite_revoked",
  "member.invite_resent",
  "member.responsavel_transferred",
  "auth.password_set_by_admin",
] as const;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ user_id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { user_id: userId } = await params;
  const authz = await requireRole("admin", { requestId, resource: "team", concessao: "team.manage" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("api_audit_log")
    .select("id, action, actor_user_id, created_at, metadata")
    .eq("organization_id", authz.org.orgId)
    .in("action", [...ACOES])
    .or(`resource_id.eq.${userId},actor_user_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) return fail("internal_error", error.message, 500, { requestId });
  return ok(data ?? [], { requestId });
}
