/**
 * GET/POST /api/v1/integrations/assessor
 * Número que recebe no Meu Assessor o aviso de cliente novo.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { chamarAssessor } from "@/lib/assessor/cliente";
import {
  blocoAssessor,
  lerAssessorNasSettings,
  type AssessorContact,
} from "@/lib/assessor/config";
import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const contactSchema = z.object({
  id: z.string().max(40).optional(),
  name: z.string().max(80).optional().default(""),
  phone: z.string().min(8).max(24),
  lead_enabled: z.boolean(),
  reply_enabled: z.boolean(),
  copy_enabled: z.boolean().optional().default(false),
});

const bodySchema = z.union([
  z.object({ contacts: z.array(contactSchema).max(12) }),
  z.object({
    phone: z.string().min(8).max(24),
    enabled: z.boolean(),
    reply_enabled: z.boolean().optional(),
  }),
]);

function paraApi(contacts: AssessorContact[]) {
  return contacts.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    lead_enabled: c.leadEnabled,
    reply_enabled: c.replyEnabled,
    copy_enabled: c.copyEnabled,
  }));
}

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const gate = await requireRole("admin", { requestId, resource: "assessor" });
  if (!gate.ok) return gate.response;

  const admin = createAdminClient();
  const { data } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", gate.org.orgId)
    .maybeSingle();

  const cfg = lerAssessorNasSettings(data?.settings);
  return ok(
    {
      contacts: paraApi(cfg.contacts),
      phone: cfg.phone,
      enabled: cfg.enabled,
      reply_enabled: cfg.replyEnabled,
      secret_configured: env.ASSESSOR_PARTNER_SECRET.trim().length > 0,
    },
    { requestId },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const gate = await requireRole("admin", { requestId, resource: "assessor" });
  if (!gate.ok) return gate.response;

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch (err) {
    return fail("validation_failed", err instanceof Error ? err.message : "body inválido", 422, {
      requestId,
    });
  }

  const admin = createAdminClient();
  const { data: org, error: readErr } = await admin
    .from("organizations")
    .select("display_name, settings")
    .eq("id", gate.org.orgId)
    .maybeSingle();
  if (readErr || !org) {
    return fail("not_found", "Organização não encontrada.", 404, { requestId });
  }

  const settings =
    org.settings && typeof org.settings === "object"
      ? { ...(org.settings as Record<string, unknown>) }
      : {};
  const anterior = lerAssessorNasSettings(settings);
  const contacts: AssessorContact[] =
    "contacts" in body
      ? body.contacts.map((c) => ({
          id: c.id?.trim() || "",
          name: c.name.trim(),
          phone: c.phone.trim(),
          leadEnabled: c.lead_enabled,
          replyEnabled: c.reply_enabled,
          copyEnabled: c.copy_enabled === true,
        }))
      : [
          {
            id: "",
            name: anterior.contacts.find((c) => c.phone === body.phone.trim())?.name || "",
            phone: body.phone.trim(),
            leadEnabled: body.enabled,
            replyEnabled: body.reply_enabled ?? anterior.replyEnabled,
            copyEnabled:
              anterior.contacts.find((c) => c.phone === body.phone.trim())?.copyEnabled ?? false,
          },
        ];
  settings.assessor = blocoAssessor(contacts);

  const { error: writeErr } = await admin
    .from("organizations")
    .update({ settings })
    .eq("id", gate.org.orgId);
  if (writeErr) {
    return fail("internal", "Não consegui gravar o número.", 500, { requestId });
  }

  const gravados = lerAssessorNasSettings({ assessor: settings.assessor }).contacts;
  let assessor: { ok: boolean; error?: string } = { ok: true };
  if (!env.ASSESSOR_PARTNER_SECRET.trim()) {
    if (gravados.length) assessor = { ok: false, error: "secret_missing" };
  } else {
    // Uma pessoa sem conversa no Assessor não pode impedir a liberação das outras.
    for (const contato of gravados) {
      const liberado = await chamarAssessor({
        action: "add",
        phone: contato.phone,
        organization: org.display_name,
      });
      if (!liberado.ok && assessor.ok) assessor = liberado;
    }
  }

  await audit({
    action: "assessor.phone_saved",
    organizationId: gate.org.orgId,
    resourceType: "organization",
    resourceId: gate.org.orgId,
    requestId,
    metadata: {
      contacts: gravados.length,
      assessor_ok: assessor.ok,
      assessor_error: assessor.error,
    },
  });

  const cfg = lerAssessorNasSettings({ assessor: settings.assessor });
  return ok(
    {
      contacts: paraApi(cfg.contacts),
      phone: cfg.phone,
      enabled: cfg.enabled,
      reply_enabled: cfg.replyEnabled,
      assessor_ok: assessor.ok,
      assessor_error: assessor.error ?? null,
    },
    { requestId },
  );
}
