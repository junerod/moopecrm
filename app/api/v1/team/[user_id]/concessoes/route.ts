/**
 * GET/PATCH /api/v1/team/[user_id]/concessoes
 * O admin da empresa marca o que o subusuário pode gravar além do papel.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { CONCESSOES, ehConcessao } from "@/lib/auth/concessoes";
import { assistentesLigados } from "@/lib/auth/ler-concessoes";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    capabilities: z.array(z.enum(CONCESSOES)),
  })
  .strict();

async function membroDaOrg(
  supabase: Awaited<ReturnType<typeof createClient>> | ReturnType<typeof createAdminClient>,
  orgId: string,
  userId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("user_organizations")
    .select("user_id")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .maybeSingle();
  return Boolean(data);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ user_id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { user_id: userId } = await params;
  const authz = await requireRole("admin", { requestId, resource: "member_grants", concessao: "team.manage" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  if (!(await membroDaOrg(admin, authz.org.orgId, userId))) {
    return fail("not_found", "Esta pessoa não está na empresa.", 404, { requestId });
  }
  const { data, error } = await admin
    .from("member_grants")
    .select("capability")
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId);
  if (error) return fail("internal_error", error.message, 500, { requestId });
  const capabilities = (data ?? []).map((row) => row.capability).filter(ehConcessao);
  return ok({ capabilities }, { requestId });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ user_id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { user_id: userId } = await params;
  const authz = await requireRole("admin", { requestId, resource: "member_grants" });
  if (!authz.ok) return authz.response;

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return fail("invalid_request", "Corpo não é JSON válido.", 400, { requestId });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return fail("unprocessable_entity", "Permissão desconhecida.", 422, {
      requestId,
      details: parsed.error.flatten(),
    });
  }

  const pedeIa = parsed.data.capabilities.some((chave) => chave !== "team.manage");
  const ligados = await assistentesLigados(authz.org.orgId);
  if (!ligados && pedeIa) {
    return fail(
      "modulo_indisponivel",
      "Esta empresa não tem assistentes liberados. A permissão de assistente ou bot não pode ser marcada.",
      403,
      { requestId },
    );
  }

  const supabase = await createClient();
  if (!(await membroDaOrg(supabase, authz.org.orgId, userId))) {
    return fail("not_found", "Esta pessoa não está na empresa.", 404, { requestId });
  }

  const { error: apagou } = await supabase
    .from("member_grants")
    .delete()
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId);
  if (apagou) return fail("internal_error", apagou.message, 500, { requestId });

  if (parsed.data.capabilities.length > 0) {
    const { error: gravou } = await supabase.from("member_grants").insert(
      parsed.data.capabilities.map((capability) => ({
        organization_id: authz.org.orgId,
        user_id: userId,
        capability,
        created_by: authz.user.id,
      })),
    );
    if (gravou) return fail("internal_error", gravou.message, 500, { requestId });
  }

  void audit({
    action: "member.grants_changed",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "membership",
    resourceId: userId,
    requestId,
    metadata: { capabilities: parsed.data.capabilities },
  });

  return ok({ capabilities: parsed.data.capabilities }, { requestId });
}
