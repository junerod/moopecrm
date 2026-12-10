/**
 * GET/POST/PATCH /api/v1/integrations/moope — conexão da organização.
 *
 * Cookie + admin. Plaintext da chave e do segredo só na criação (ou rotação).
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { env } from "@/lib/env";
import { gerarChaveDeEntrada, gerarSegredoDeSaida } from "@/lib/moope/chave";
import {
  garantirAgenteAtendimentoLocadora,
  NOME_AGENTE_ATENDIMENTO_LOCADORA,
} from "@/lib/moope/agente-atendimento-locadora";
import { respostaDiretaDaConexao } from "@/lib/moope/resposta-direta";
import { MOOPE_KINDS } from "@/lib/moope/tipos";
import { encryptWebhookSecret } from "@/lib/webhooks/secrets";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const COLS =
  "id, organization_id, kind, partner_webhook_url, partner_api_url, inbound_key_prefix, status, resposta_direta, created_at, updated_at";

const urlOpcional = z.string().url().optional().or(z.literal(""));

const criarSchema = z.object({
  kind: z.enum(MOOPE_KINDS),
  partner_webhook_url: urlOpcional,
  partner_api_url: urlOpcional,
});

const patchSchema = z.object({
  kind: z.enum(MOOPE_KINDS).optional(),
  partner_webhook_url: urlOpcional.nullable(),
  partner_api_url: urlOpcional.nullable(),
  status: z.enum(["active", "disabled"]).optional(),
  resposta_direta: z.boolean().optional(),
  rotate_inbound: z.boolean().optional(),
  rotate_outbound: z.boolean().optional(),
});

function publico(row: Record<string, unknown>) {
  return {
    ...row,
    public_url: env.NEXT_PUBLIC_APP_URL,
  };
}

async function agenteDaLocadora(
  admin: ReturnType<typeof createAdminClient>,
  orgId: string,
  kind: unknown,
  userId: string,
  criar: boolean,
): Promise<Record<string, unknown> | undefined> {
  if (kind !== "locadora") return undefined;
  if (criar) {
    try {
      const r = await garantirAgenteAtendimentoLocadora(admin, orgId, userId);
      if (!r.ok) return { status: "ausente", motivo: r.motivo };
      return { id: r.agent_id, status: r.status, origem: r.origem, motivo: r.motivo };
    } catch {
      return { status: "ausente", motivo: "falha_ao_criar" };
    }
  }
  const { data } = await admin
    .from("ai_agents")
    .select("id, published_version_id")
    .eq("organization_id", orgId)
    .eq("name", NOME_AGENTE_ATENDIMENTO_LOCADORA)
    .is("archived_at", null)
    .maybeSingle();
  if (!data) return { status: "ausente" };
  return {
    id: (data as { id: string }).id,
    status: (data as { published_version_id: string | null }).published_version_id
      ? "published"
      : "draft",
  };
}

export async function GET(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "moope_connection" });
  if (!authz.ok) return authz.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("moope_connections")
    .select(COLS)
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!data) return ok(null, { requestId });
  const admin = createAdminClient();
  const agente = await agenteDaLocadora(
    admin,
    authz.org.orgId,
    (data as { kind?: string }).kind,
    authz.user.id,
    false,
  );
  return ok({ ...publico(data as Record<string, unknown>), agente }, { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "moope_connection" });
  if (!authz.ok) return authz.response;

  let body: z.infer<typeof criarSchema>;
  try {
    body = criarSchema.parse(await req.json());
  } catch (err) {
    return fail("validation_failed", err instanceof Error ? err.message : "body inválido", 422, {
      requestId,
    });
  }

  const admin = createAdminClient();
  const { data: ja } = await admin
    .from("moope_connections")
    .select("id")
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (ja) {
    return fail("state_conflict", "Esta organização já tem uma conexão MOOPE. Use PATCH.", 409, {
      requestId,
    });
  }

  const entrada = gerarChaveDeEntrada();
  const saida = gerarSegredoDeSaida();
  const enc = await encryptWebhookSecret(admin, saida);
  if (!enc) {
    return fail(
      "internal_error",
      "Cifra indisponível nesta instalação — o segredo de saída não foi gravado.",
      422,
      { requestId },
    );
  }

  const webhook =
    body.partner_webhook_url && body.partner_webhook_url.length > 0
      ? body.partner_webhook_url
      : null;
  const apiUrl =
    body.partner_api_url && body.partner_api_url.length > 0 ? body.partner_api_url : null;

  const { data: created, error } = await admin
    .from("moope_connections")
    .insert({
      organization_id: authz.org.orgId,
      kind: body.kind,
      partner_webhook_url: webhook,
      partner_api_url: apiUrl,
      inbound_key_prefix: entrada.prefix,
      inbound_key_hash: entrada.hash,
      outbound_secret_enc: enc,
      status: "active",
      created_by_user_id: authz.user.id,
    } as never)
    .select(COLS)
    .single();
  if (error || !created) {
    return fail("internal_error", error?.message ?? "falha ao criar", 500, { requestId });
  }

  await audit({
    action: "moope.connection_created",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "moope_connection",
    resourceId: (created as { id: string }).id,
    requestId,
    metadata: { kind: body.kind, prefix: entrada.prefix },
  });

  const agente = await agenteDaLocadora(admin, authz.org.orgId, body.kind, authz.user.id, true);

  return ok(
    {
      ...publico(created as Record<string, unknown>),
      inbound_key: entrada.plaintext,
      outbound_secret: saida,
      agente,
      _warning: "Salve a chave e o segredo agora — eles não serão mostrados novamente.",
    },
    { status: 201, requestId },
  );
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "moope_connection" });
  if (!authz.ok) return authz.response;

  let body: z.infer<typeof patchSchema>;
  try {
    body = patchSchema.parse(await req.json());
  } catch (err) {
    return fail("validation_failed", err instanceof Error ? err.message : "body inválido", 422, {
      requestId,
    });
  }

  const admin = createAdminClient();
  const { data: atual } = await admin
    .from("moope_connections")
    .select("id, kind")
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (!atual) return fail("not_found", "Não há conexão MOOPE nesta organização.", 404, { requestId });
  const kindEfetivo = body.kind ?? (atual as { kind: string }).kind;
  if (body.resposta_direta === true && kindEfetivo !== "locadora") {
    return fail(
      "validation_failed",
      "Resposta direta só existe na locadora. Facejus e quem atende na mão não usam este caminho.",
      422,
      { requestId },
    );
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.kind) patch.kind = body.kind;
  if (body.status) patch.status = body.status;
  if (body.partner_webhook_url !== undefined) {
    patch.partner_webhook_url =
      body.partner_webhook_url && body.partner_webhook_url.length > 0
        ? body.partner_webhook_url
        : null;
  }
  if (body.partner_api_url !== undefined) {
    patch.partner_api_url =
      body.partner_api_url && body.partner_api_url.length > 0 ? body.partner_api_url : null;
  }
  if (kindEfetivo !== "locadora") {
    patch.resposta_direta = false;
  } else if (body.resposta_direta !== undefined) {
    patch.resposta_direta = respostaDiretaDaConexao({
      kind: "locadora",
      status: "active",
      resposta_direta: body.resposta_direta,
    });
  }

  let inboundPlain: string | undefined;
  let outboundPlain: string | undefined;
  if (body.rotate_inbound) {
    const entrada = gerarChaveDeEntrada();
    patch.inbound_key_prefix = entrada.prefix;
    patch.inbound_key_hash = entrada.hash;
    inboundPlain = entrada.plaintext;
  }
  if (body.rotate_outbound) {
    const saida = gerarSegredoDeSaida();
    const enc = await encryptWebhookSecret(admin, saida);
    if (!enc) {
      return fail("internal_error", "Cifra indisponível — não rodei o segredo.", 422, { requestId });
    }
    patch.outbound_secret_enc = enc;
    outboundPlain = saida;
  }

  const { data: updated, error } = await admin
    .from("moope_connections")
    .update(patch as never)
    .eq("id", (atual as { id: string }).id)
    .eq("organization_id", authz.org.orgId)
    .select(COLS)
    .single();
  if (error || !updated) {
    return fail("internal_error", error?.message ?? "falha ao atualizar", 500, { requestId });
  }

  await audit({
    action: "moope.connection_updated",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "moope_connection",
    resourceId: (updated as { id: string }).id,
    requestId,
    metadata: {
      rotate_inbound: Boolean(body.rotate_inbound),
      rotate_outbound: Boolean(body.rotate_outbound),
      resposta_direta: patch.resposta_direta === true,
    },
  });

  const agente = await agenteDaLocadora(
    admin,
    authz.org.orgId,
    (updated as { kind?: string }).kind,
    authz.user.id,
    true,
  );

  return ok(
    {
      ...publico(updated as Record<string, unknown>),
      agente,
      ...(inboundPlain ? { inbound_key: inboundPlain } : {}),
      ...(outboundPlain ? { outbound_secret: outboundPlain } : {}),
    },
    { requestId },
  );
}

/**
 * Tira a ligação do escritório desta empresa. A vaga fica livre.
 * O WhatsApp, os contatos e o funil ficam. O token "Escritório" deixa de valer.
 */
export async function DELETE(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "moope_connection" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const { data: atual } = await admin
    .from("moope_connections")
    .select("id, kind")
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (!atual) return fail("not_found", "Não há ligação nesta empresa.", 404, { requestId });
  const kind = (atual as { kind: string }).kind;
  if (kind !== "juridico") {
    return fail(
      "state_conflict",
      "Esta empresa está ligada como locadora. O desfazer desta tela é o do escritório.",
      409,
      { requestId },
    );
  }

  const id = (atual as { id: string }).id;
  const { error } = await admin
    .from("moope_connections")
    .delete()
    .eq("id", id)
    .eq("organization_id", authz.org.orgId);
  if (error) return fail("internal_error", error.message, 500, { requestId });

  const agora = new Date().toISOString();
  await admin
    .from("api_tokens")
    .update({ revoked_at: agora, revoked_by: authz.user.id, updated_at: agora } as never)
    .eq("organization_id", authz.org.orgId)
    .eq("name", "Escritório")
    .is("revoked_at", null);

  await admin
    .from("ai_agents")
    .update({ published_version_id: null, is_active: false } as never)
    .eq("organization_id", authz.org.orgId)
    .eq("name", "Secretaria do escritório")
    .is("archived_at", null);

  await audit({
    action: "moope.connection_removed",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "moope_connection",
    resourceId: id,
    requestId,
    metadata: { kind },
  });

  return ok({ removed: true }, { requestId });
}
