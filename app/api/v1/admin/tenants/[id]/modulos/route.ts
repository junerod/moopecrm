/**
 * PATCH /api/v1/admin/tenants/[id]/modulos
 * A instalação liga ou desliga um módulo do cliente. Sem linha, o módulo fica ligado.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { MODULOS_DE_ACESSO } from "@/lib/auth/acesso";
import { requirePlatformAdmin } from "@/lib/auth/requirePlatformAdmin";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    modulos: z.record(z.enum(MODULOS_DE_ACESSO), z.boolean()),
  })
  .strict();

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await params;
  try {
    await requirePlatformAdmin();
  } catch {
    return fail("forbidden", "Platform admin required", 403, { requestId });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("organization_modules")
    .select("module_key, enabled")
    .eq("organization_id", id);
  if (error) return fail("internal_error", error.message, 500, { requestId });
  const modulos: Record<string, boolean> = {};
  for (const chave of MODULOS_DE_ACESSO) modulos[chave] = true;
  for (const row of data ?? []) modulos[row.module_key] = row.enabled;
  return ok({ modulos }, { requestId });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await params;
  let adminCtx: Awaited<ReturnType<typeof requirePlatformAdmin>>;
  try {
    adminCtx = await requirePlatformAdmin();
  } catch {
    return fail("forbidden", "Platform admin required", 403, { requestId });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return fail("invalid_request", "Corpo não é JSON válido.", 400, { requestId });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return fail("validation_error", "Informe os módulos desta empresa.", 400, {
      requestId,
      details: parsed.error.flatten(),
    });
  }

  const admin = createAdminClient();
  const { data: org } = await admin.from("organizations").select("id").eq("id", id).maybeSingle();
  if (!org) return fail("not_found", "Tenant not found", 404, { requestId });

  const linhas = Object.entries(parsed.data.modulos).map(([module_key, enabled]) => ({
    organization_id: id,
    module_key,
    enabled,
    updated_at: new Date().toISOString(),
  }));
  const { error } = await admin.from("organization_modules").upsert(linhas);
  if (error) return fail("internal_error", error.message, 500, { requestId });

  void audit({
    action: "tenant.modules_changed",
    actorUserId: adminCtx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    organizationId: id,
    resourceType: "organization",
    resourceId: id,
    requestId,
    metadata: { modulos: parsed.data.modulos },
  });

  return ok({ modulos: parsed.data.modulos }, { requestId });
}
