/**
 * PATCH /api/v1/admin/tenants/[id]/assentos
 * O superadmin libera quantos subusuários a empresa pode criar,
 * e se ela pode ter assistente e bot. Não desce abaixo do que já está em uso.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { retratoDeAssentos } from "@/lib/auth/ler-concessoes";
import { requirePlatformAdmin } from "@/lib/auth/requirePlatformAdmin";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    seat_limit: z.number().int().min(0).max(10000),
    assistant_limit: z.number().int().min(0).max(10000).optional(),
    bot_limit: z.number().int().min(0).max(10000).optional(),
    assistentes_habilitados: z.boolean(),
  })
  .strict();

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
    return fail("validation_error", "Informe o número de subusuários e se assistentes ficam ligados.", 400, {
      requestId,
      details: parsed.error.flatten(),
    });
  }

  const admin = createAdminClient();
  const { data: org } = await admin
    .from("organizations")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!org) return fail("not_found", "Tenant not found", 404, { requestId });

  const retrato = await retratoDeAssentos(admin, id);
  if (!retrato) {
    return fail("internal_error", "Não consegui contar os assentos.", 500, { requestId });
  }
  if (parsed.data.seat_limit < retrato.usados) {
    return fail(
      "unprocessable_entity",
      `Já existem ${retrato.usados} subusuários em uso. O teto não pode ficar abaixo disso.`,
      422,
      { requestId },
    );
  }

  const assistant_limit = parsed.data.assistant_limit ?? (parsed.data.assistentes_habilitados ? 5 : 0);
  const bot_limit = parsed.data.bot_limit ?? (parsed.data.assistentes_habilitados ? 5 : 0);
  const { error } = await admin
    .from("organizations")
    .update({
      seat_limit: parsed.data.seat_limit,
      assistant_limit,
      bot_limit,
      assistentes_habilitados: assistant_limit > 0 || bot_limit > 0,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return fail("internal_error", error.message, 500, { requestId });

  void audit({
    action: "tenant.seat_limit_changed",
    actorUserId: adminCtx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    organizationId: id,
    resourceType: "organization",
    resourceId: id,
    requestId,
    metadata: {
      seat_limit: parsed.data.seat_limit,
      assistentes_habilitados: assistant_limit > 0 || bot_limit > 0,
      assistant_limit,
      bot_limit,
      usados: retrato.usados,
    },
  });

  return ok(
    {
      seat_limit: parsed.data.seat_limit,
      assistant_limit,
      bot_limit,
      assistentes_habilitados: assistant_limit > 0 || bot_limit > 0,
      usados: retrato.usados,
    },
    { requestId },
  );
}
