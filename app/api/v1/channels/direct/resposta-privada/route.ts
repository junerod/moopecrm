/**
 * POST — uma resposta privada ao comentário, pedida por uma pessoa.
 * Não dispara sozinha e não usa o envio normal do Direct.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { enviarRespostaPrivadaUmaVez } from "@/lib/channels/direct";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  conversation_id: z.string().uuid(),
  texto: z.string().trim().min(1).max(1000),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "conversations" });
  if (!authz.ok) return authz.response;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("invalid_request", "Escreva a resposta.", 422, { requestId });

  const enviado = await enviarRespostaPrivadaUmaVez(createAdminClient(), {
    organizationId: authz.org.orgId,
    conversationId: parsed.data.conversation_id,
    texto: parsed.data.texto,
  });
  if (!enviado.ok) return fail("invalid_request", enviado.motivo, 422, { requestId });

  await audit({
    action: "presenca.resposta_privada",
    organizationId: authz.org.orgId,
    actorUserId: authz.user.id,
    resourceType: "conversations",
    resourceId: parsed.data.conversation_id,
    requestId,
    metadata: { uma_vez: true },
  });

  return ok({ enviado: true }, { requestId });
}
