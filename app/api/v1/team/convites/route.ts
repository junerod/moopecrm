/**
 * GET /api/v1/team/convites — convites ainda pendentes desta empresa.
 * A v1 devolve array em `data`, no mesmo molde da lista de membros.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "team", concessao: "team.manage" });
  if (!authz.ok) return authz.response;
  if (!isServiceRoleConfigured()) return ok([], { requestId });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("team_invites")
    .select("id, email, role, preset, full_name, phone, job_title, expires_at, created_at")
    .eq("organization_id", authz.org.orgId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) return fail("internal_error", error.message, 500, { requestId });
  return ok(data ?? [], { requestId });
}
