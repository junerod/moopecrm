/**
 * POST /api/v1/integrations/assessor/copia
 * O Assessor chama quando Tatiana ou o DEV manda `/crm ligar <login>`
 * ou `/crm desligar <login>`. Liga só a cópia daquele telefone.
 */
import { randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  acharOrgPorLogin,
  aplicarCopiaNoContato,
  listaDeLogins,
  nomeDoOperadorDaCopia,
  podeLigarCopia,
} from "@/lib/assessor/copia-comando";
import { blocoAssessor, lerAssessorNasSettings } from "@/lib/assessor/config";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  phone: z.string().min(8).max(24),
  login: z.string().min(2).max(80),
  enabled: z.boolean(),
});

function segredoConfere(got: string | null): boolean {
  const expected = env.ASSESSOR_PARTNER_SECRET.trim();
  if (!expected || !got) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  if (!segredoConfere(req.headers.get("x-assessor-moope-secret"))) {
    return fail("unauthenticated", "Segredo do Assessor inválido.", 401, { requestId });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch (err) {
    return fail("validation_failed", err instanceof Error ? err.message : "body inválido", 422, {
      requestId,
    });
  }

  if (!podeLigarCopia(body.phone)) {
    return fail("forbidden", "Esse número não liga a cópia do CRM.", 403, { requestId });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.from("organizations").select("id, slug, display_name, settings");
  if (error) return fail("internal", "Não li as organizações.", 500, { requestId });

  const orgs = (data ?? []).map((org) => ({
    id: org.id as string,
    slug: String(org.slug || ""),
    display_name: String(org.display_name || ""),
    settings: org.settings,
  }));
  const busca = acharOrgPorLogin(orgs, body.login);
  if (busca.kind === "vazio" || busca.kind === "nenhuma") {
    return fail("not_found", "Não achei esse login de cliente.", 404, { requestId });
  }
  if (busca.kind === "varias") {
    return fail("conflict", `Achei mais de um cliente: ${listaDeLogins(busca.orgs)}.`, 409, {
      requestId,
      details: { logins: busca.orgs.map((org) => org.slug) },
    });
  }

  const org = orgs.find((item) => item.id === busca.org.id);
  if (!org) return fail("not_found", "Não achei esse login de cliente.", 404, { requestId });

  const settings =
    org.settings && typeof org.settings === "object"
      ? { ...(org.settings as Record<string, unknown>) }
      : {};
  const atual = lerAssessorNasSettings(settings);
  settings.assessor = blocoAssessor(
    aplicarCopiaNoContato(
      atual.contacts,
      body.phone,
      body.enabled,
      nomeDoOperadorDaCopia(body.phone),
    ),
  );

  const { error: writeErr } = await admin
    .from("organizations")
    .update({ settings })
    .eq("id", org.id);
  if (writeErr) return fail("internal", "Não gravei a cópia.", 500, { requestId });

  await audit({
    action: "assessor.copy_toggled",
    organizationId: org.id,
    resourceType: "organization",
    resourceId: org.id,
    requestId,
    metadata: { enabled: body.enabled, login: org.slug },
  });

  return ok(
    {
      enabled: body.enabled,
      login: org.slug,
      organization: org.display_name,
    },
    { requestId },
  );
}
