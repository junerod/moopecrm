/**
 * Depois de autorizar: inscreve o webhook e puxa o Direct que a Graph já vê.
 *
 * Sem `subscribed_apps` a Meta autoriza a conta e não entrega DM. Sem o
 * puxão, conversa que já estava no Instagram não entra na Inbox — a
 * plataforma não devolve histórico sozinha.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

import { ingestDirectInbound } from "./ingest";
import type { DirectInboundEvent } from "./webhook";

function graphVersion(): string {
  return process.env.META_GRAPH_VERSION ?? "v22.0";
}

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

export async function inscreverWebhookDoDirect(input: {
  token: string;
  accountId: string;
  /** Default é só mensagem. Comentário entra junto, nunca no lugar. */
  campos?: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const accountId = input.accountId.trim();
  const token = input.token.trim();
  if (!accountId || !token) return { ok: false, reason: "credencial_ausente" };

  const url = `https://graph.instagram.com/${graphVersion()}/${encodeURIComponent(accountId)}/subscribed_apps`;
  const pedido = async (campos: string): Promise<{ ok: boolean; reason?: string }> => {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ subscribed_fields: campos }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok || body.error) {
        return { ok: false, reason: body.error?.message ?? `http_${res.status}` };
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: "rede" };
    }
  };

  // Comentário e Direct no mesmo fio. Se a Meta recusar o comentário, a
  // mensagem continua inscrita — perder os dois por causa de um campo é pior.
  const campos = input.campos ?? "messages,comments";
  const primeira = await pedido(campos);
  if (primeira.ok || !campos.includes("comments")) return primeira;
  return pedido("messages");
}

export function mensagensDoDirectDaGraph(
  body: unknown,
  accountId: string,
): DirectInboundEvent[] {
  const raiz = obj(body);
  const filas = Array.isArray(raiz?.data) ? raiz.data : [];
  const out: DirectInboundEvent[] = [];

  for (const fila of filas) {
    const conv = obj(fila);
    const mensagens = obj(conv?.messages);
    const itens = Array.isArray(mensagens?.data) ? mensagens.data : [];
    for (const item of itens) {
      const msg = obj(item);
      if (!msg) continue;
      const from = obj(msg.from);
      const fromId = str(from?.id);
      const mid = str(msg.id);
      if (!fromId || !mid) continue;
      if (fromId === accountId) continue;

      const quando = str(msg.created_time);
      out.push({
        kind: "inbound_message",
        accountId,
        from: fromId,
        username: str(from?.username),
        externalId: mid,
        text: str(msg.message),
        sentAt: quando ? new Date(quando) : new Date(),
        referral: null,
      });
    }
  }
  return out;
}

export async function listarMensagensDoDirect(input: {
  token: string;
  accountId: string;
}): Promise<DirectInboundEvent[]> {
  const fields =
    "id,updated_time,participants{id,username},messages.limit(20){id,created_time,from,message}";
  const url = `https://graph.instagram.com/${graphVersion()}/me/conversations?platform=instagram&fields=${encodeURIComponent(fields)}&limit=25`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${input.token.trim()}` },
  });
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = obj(body)?.error;
    const msg = obj(err)?.message;
    throw new Error(typeof msg === "string" ? msg : `http_${res.status}`);
  }
  return mensagensDoDirectDaGraph(body, input.accountId);
}

/** Comentários que a Graph devolveu junto do post. Lista vazia não é erro. */
export function comentariosDaMidiaDaGraph(
  body: unknown,
  accountId: string,
): DirectInboundEvent[] {
  const raiz = obj(body);
  const posts = Array.isArray(raiz?.data) ? raiz.data : [];
  const out: DirectInboundEvent[] = [];

  for (const post of posts) {
    const media = obj(post);
    const mediaId = str(media?.id);
    const comentarios = obj(media?.comments);
    const itens = Array.isArray(comentarios?.data) ? comentarios.data : [];
    for (const item of itens) {
      const c = obj(item);
      if (!c || !mediaId) continue;
      const id = str(c.id);
      const username = str(c.username) ?? str(obj(c.from)?.username);
      const fromId = str(obj(c.from)?.id) ?? (username ? `iguser:${username}` : null);
      if (!id || !fromId || fromId === accountId) continue;
      const quando = str(c.timestamp);
      out.push({
        kind: "inbound_message",
        accountId,
        from: fromId,
        username,
        externalId: `comment:${id}`,
        text: str(c.text),
        sentAt: quando ? new Date(quando) : new Date(),
        referral: null,
        entrada: "comentario",
        mediaId,
      });
    }
  }
  return out;
}

export async function listarComentariosRecentes(input: {
  token: string;
  accountId: string;
}): Promise<DirectInboundEvent[]> {
  const fields = "id,comments.limit(20){id,text,username,timestamp,from}";
  const url = `https://graph.instagram.com/${graphVersion()}/me/media?fields=${encodeURIComponent(fields)}&limit=25`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${input.token.trim()}` },
  });
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = obj(body)?.error;
    const msg = obj(err)?.message;
    throw new Error(typeof msg === "string" ? msg : `http_${res.status}`);
  }
  return comentariosDaMidiaDaGraph(body, input.accountId);
}

export function assinarComentariosJuntoComMensagens(input: {
  token: string;
  accountId: string;
}) {
  return inscreverWebhookDoDirect({ ...input, campos: "messages,comments" });
}

export async function receberDirectAposAutorizar(
  admin: SupabaseClient,
  input: { organizationId: string; accountId: string; token: string },
): Promise<{ subscribed: boolean; imported: number }> {
  const inscricao = await inscreverWebhookDoDirect({
    token: input.token,
    accountId: input.accountId,
  });
  if (!inscricao.ok) {
    logger.warn("direct.inscrever_webhook", { reason: inscricao.reason ?? "falhou" });
  }

  const eventos: DirectInboundEvent[] = [];
  try {
    eventos.push(
      ...(await listarMensagensDoDirect({
        token: input.token,
        accountId: input.accountId,
      })),
    );
  } catch (err) {
    logger.warn("direct.listar_legado", {
      reason: err instanceof Error ? err.message : "falhou",
    });
  }
  try {
    eventos.push(
      ...(await listarComentariosRecentes({
        token: input.token,
        accountId: input.accountId,
      })),
    );
  } catch (err) {
    logger.warn("direct.listar_comentarios", {
      reason: err instanceof Error ? err.message : "falhou",
    });
  }

  let imported = 0;
  for (const evento of eventos) {
    const r = await ingestDirectInbound(admin, evento, {
      organizationId: input.organizationId,
    });
    if (r.status === "ingested") imported += 1;
  }
  return { subscribed: inscricao.ok, imported };
}
