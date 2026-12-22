/**
 * POST /api/v1/team/convites/[id]/reenviar — novo link de 24h para o mesmo convite.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { env } from "@/lib/env";
import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { signInviteToken, INVITE_TTL_SECONDS } from "@/lib/auth/invite-token";
import { ROTULO_DO_PAPEL, type Role } from "@/lib/auth/types";
import { buildInviteEmail } from "@/lib/email/templates/invite";
import { sendEmail } from "@/lib/email/resend";
import { marcaDaSaida } from "@/lib/branding/saida";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await params;
  const authz = await requireRole("admin", { requestId, resource: "team", concessao: "team.manage" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const { data: convite, error } = await admin
    .from("team_invites")
    .select("id, email, role, full_name")
    .eq("id", id)
    .eq("organization_id", authz.org.orgId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!convite) return fail("not_found", "Este convite já não está pendente.", 404, { requestId });

  const exp = Math.floor(Date.now() / 1000) + INVITE_TTL_SECONDS;
  const token = signInviteToken({
    invite_id: convite.id,
    email: convite.email,
    organization_id: authz.org.orgId,
    role: convite.role,
    exp,
  });
  const acceptUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/team/accept-invite/${token}`;
  const expiresAt = new Date(exp * 1000);
  const marca = await marcaDaSaida(authz.org.orgId);
  const { subject, html, text } = buildInviteEmail({
    inviterName: authz.user.full_name ?? authz.user.email ?? "Um colega",
    orgName: authz.org.name,
    acceptUrl,
    role: ROTULO_DO_PAPEL[convite.role as Role] ?? convite.role,
    expiresAt,
    marca,
  });
  const result = await sendEmail({
    to: convite.email,
    subject,
    html,
    text,
    fromName: marca.nome,
    tags: [
      { name: "kind", value: "team_invite" },
      { name: "org", value: authz.org.orgId },
    ],
  });

  const { error: updErr } = await admin
    .from("team_invites")
    .update({ expires_at: expiresAt.toISOString() })
    .eq("id", convite.id)
    .eq("organization_id", authz.org.orgId);
  if (updErr) return fail("internal_error", updErr.message, 500, { requestId });

  void audit({
    action: "member.invite_resent",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "membership",
    resourceId: convite.id,
    requestId,
    metadata: { email: convite.email, email_dispatched: result.ok },
  });

  return ok(
    {
      id: convite.id,
      email: convite.email,
      accept_url: acceptUrl,
      email_dispatched: result.ok,
      expires_at: expiresAt.toISOString(),
    },
    { requestId },
  );
}
