/**
 * GET  — a tela de confirmação pergunta o nome da empresa logada.
 * POST — cria a ligação do escritório e devolve um código de uso único.
 *
 * Cookie de admin. O corpo não escolhe a organização. O código não leva
 * chave nenhuma: o escritório troca o código na rota de resgate.
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { Redis } from "@upstash/redis";
import { z } from "zod";

import {
  ESCOPO_FUNIL_DO_CRM,
  ESCOPO_LEITURA_DO_CRM,
  instanteDaValidade,
} from "@/lib/api-tokens/contrato";
import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { gerarChaveDeEntrada, gerarSegredoDeSaida } from "@/lib/moope/chave";
import { destinoComCodigo, voltaDoEscritorio } from "@/lib/moope/parear-escritorio";
import { encryptWebhookSecret } from "@/lib/webhooks/secrets";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const TTL_SEGUNDOS = 600;
const PREFIXO = "facejus:parear:";

const pedidoSchema = z.object({
  volta: z.string().min(1).max(300),
  escritorio: z.string().regex(/^\d{1,20}$/),
  state: z.string().regex(/^[a-f0-9]{32}$/),
});

function redis() {
  return new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });
}

function lerPedido(url: URL) {
  return pedidoSchema.safeParse({
    volta: url.searchParams.get("volta") ?? "",
    escritorio: url.searchParams.get("escritorio") ?? "",
    state: url.searchParams.get("state") ?? "",
  });
}

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "moope_connection" });
  if (!authz.ok) return authz.response;

  const pedido = lerPedido(req.nextUrl);
  if (!pedido.success) {
    return fail("validation_failed", "Abra a ligação a partir do escritório.", 422, { requestId });
  }
  const volta = voltaDoEscritorio(pedido.data.volta, pedido.data.escritorio);
  if (!volta.ok) return fail("validation_failed", volta.erro, 422, { requestId });

  const host = new URL(pedido.data.volta).host;
  return ok({ empresa: authz.org.name, destino: host }, { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "moope_connection" });
  if (!authz.ok) return authz.response;

  let body: z.infer<typeof pedidoSchema>;
  try {
    body = pedidoSchema.parse(await req.json());
  } catch {
    return fail("validation_failed", "Abra a ligação a partir do escritório.", 422, { requestId });
  }
  const volta = voltaDoEscritorio(body.volta, body.escritorio);
  if (!volta.ok) return fail("validation_failed", volta.erro, 422, { requestId });

  const admin = createAdminClient();
  const { data: atual } = await admin
    .from("moope_connections")
    .select("id, kind")
    .eq("organization_id", authz.org.orgId)
    .maybeSingle();
  if (atual && (atual as { kind: string }).kind !== "juridico") {
    return fail(
      "state_conflict",
      "Esta empresa já está ligada como locadora. O escritório usa outra empresa.",
      409,
      { requestId },
    );
  }

  const entrada = gerarChaveDeEntrada();
  const saida = gerarSegredoDeSaida();
  const cifrado = await encryptWebhookSecret(admin, saida);
  if (!cifrado) {
    return fail("internal_error", "Não consegui guardar o segredo nesta instalação.", 422, {
      requestId,
    });
  }

  const agora = new Date().toISOString();
  let connectionId: string;
  let acao: "moope.connection_created" | "moope.connection_updated" = "moope.connection_created";
  if (!atual) {
    const { data: created, error } = await admin
      .from("moope_connections")
      .insert({
        organization_id: authz.org.orgId,
        kind: "juridico",
        partner_webhook_url: volta.webhook,
        inbound_key_prefix: entrada.prefix,
        inbound_key_hash: entrada.hash,
        outbound_secret_enc: cifrado,
        status: "active",
        created_by_user_id: authz.user.id,
      } as never)
      .select("id")
      .single();
    if (error || !created) {
      return fail("internal_error", error?.message ?? "Não criei a ligação.", 500, { requestId });
    }
    connectionId = (created as { id: string }).id;
  } else {
    acao = "moope.connection_updated";
    const { data: updated, error } = await admin
      .from("moope_connections")
      .update({
        kind: "juridico",
        status: "active",
        partner_webhook_url: volta.webhook,
        inbound_key_prefix: entrada.prefix,
        inbound_key_hash: entrada.hash,
        outbound_secret_enc: cifrado,
        resposta_direta: false,
        updated_at: agora,
      } as never)
      .eq("id", (atual as { id: string }).id)
      .eq("organization_id", authz.org.orgId)
      .select("id")
      .single();
    if (error || !updated) {
      return fail("internal_error", error?.message ?? "Não atualizei a ligação.", 500, { requestId });
    }
    connectionId = (updated as { id: string }).id;
  }

  const prefixo = `dsk_${randomBytes(4).toString("hex")}`;
  const segredoToken = randomBytes(32).toString("base64url");
  const token = `${prefixo}_${segredoToken}`;
  const tokenHash = createHash("sha256").update(token).digest();
  const validade = instanteDaValidade(undefined, 1825);
  if (!validade.ok) {
    return fail("validation_failed", validade.message, 422, { requestId });
  }

  const supabase = await createClient();
  const { data: tokenRow, error: tokenErr } = await supabase
    .from("api_tokens")
    .insert({
      organization_id: authz.org.orgId,
      created_by: authz.user.id,
      name: "Escritório",
      prefix: prefixo,
      token_hash: `\\x${tokenHash.toString("hex")}`,
      scopes: [ESCOPO_LEITURA_DO_CRM, ESCOPO_FUNIL_DO_CRM],
      expires_at: validade.expiresAt,
    })
    .select("id")
    .single();
  if (tokenErr || !tokenRow) {
    return fail("internal_error", tokenErr?.message ?? "Não criei o acesso do escritório.", 500, {
      requestId,
    });
  }

  const codigo = randomBytes(32).toString("base64url");
  try {
    await redis().set(
      `${PREFIXO}${codigo}`,
      JSON.stringify({
        url: env.NEXT_PUBLIC_APP_URL.replace(/\/$/, ""),
        token,
        chave: entrada.plaintext,
        segredo: saida,
      }),
      { ex: TTL_SEGUNDOS },
    );
  } catch (err) {
    logger.warn("ligação do escritório sem código", {
      organization_id: authz.org.orgId,
      motivo: err instanceof Error ? err.message : "redis",
    });
    return fail("unavailable", "Não guardei a ligação. Tente de novo.", 503, { requestId });
  }

  await audit({
    action: acao,
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "moope_connection",
    resourceId: connectionId,
    requestId,
    metadata: { kind: "juridico", origem: "botao_do_escritorio", prefix: entrada.prefix },
  });
  await audit({
    action: "token.created",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "api_token",
    resourceId: (tokenRow as { id: string }).id,
    requestId,
    metadata: {
      name: "Escritório",
      prefix: prefixo,
      scopes: [ESCOPO_LEITURA_DO_CRM, ESCOPO_FUNIL_DO_CRM],
      origem: "botao_do_escritorio",
    },
  });

  return ok(
    { destino: destinoComCodigo(body.volta, codigo, body.state) },
    { requestId, status: 201 },
  );
}
