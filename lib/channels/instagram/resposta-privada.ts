/**
 * Uma resposta privada por comentário, e só quando uma pessoa pede.
 *
 * Não passa pelo envio normal do Direct: aquele caminho fala com quem já
 * abriu a DM. Comentário não abre essa janela. Chamar os dois pelo mesmo
 * botão publicaria no fio errado.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveDirectCreds } from "./credentials";

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function podeResponderEmPrivado(metadata: Record<string, unknown> | null): boolean {
  if (!metadata) return false;
  if (metadata.entrada !== "comentario") return false;
  return metadata.resposta_privada !== true;
}

export async function enviarRespostaPrivadaUmaVez(
  admin: SupabaseClient,
  input: {
    organizationId: string;
    conversationId: string;
    texto: string;
    fetchImpl?: typeof fetch;
  },
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const texto = input.texto.trim();
  if (!texto) return { ok: false, motivo: "Escreva a resposta." };

  const { data: conversa } = await admin
    .from("conversations")
    .select("id, metadata, channel_session_id, contact_id")
    .eq("id", input.conversationId)
    .eq("organization_id", input.organizationId)
    .maybeSingle();
  if (!conversa) return { ok: false, motivo: "Conversa não encontrada." };
  const metadata = obj(conversa.metadata);
  if (!podeResponderEmPrivado(metadata)) {
    return { ok: false, motivo: "Esta conversa não é um comentário, ou a resposta privada já saiu." };
  }

  const { data: sessao } = await admin
    .from("channel_sessions")
    .select("instagram_account_id")
    .eq("id", conversa.channel_session_id as string)
    .eq("organization_id", input.organizationId)
    .maybeSingle();
  const accountId = typeof sessao?.instagram_account_id === "string" ? sessao.instagram_account_id : "";
  if (!accountId) return { ok: false, motivo: "A conta do Direct não está nesta conversa." };

  const creds = await resolveDirectCreds(admin, {
    organizationId: input.organizationId,
    accountId,
  });
  if (!creds) return { ok: false, motivo: "Sem token para responder." };

  const { data: comentario } = await admin
    .from("messages")
    .select("external_id")
    .eq("organization_id", input.organizationId)
    .eq("conversation_id", input.conversationId)
    .like("external_id", "comment:%")
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const externalId = typeof comentario?.external_id === "string" ? comentario.external_id : "";
  const commentId = externalId.startsWith("comment:") ? externalId.slice("comment:".length) : "";
  if (!commentId) return { ok: false, motivo: "Não achei o comentário para responder." };

  const fetchImpl = input.fetchImpl ?? fetch;
  const url = `https://graph.instagram.com/${creds.graphVersion}/${encodeURIComponent(creds.accountId)}/messages`;
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipient: { comment_id: commentId },
        message: { text: texto },
      }),
    });
  } catch {
    return { ok: false, motivo: "A rede não respondeu. Nada foi enviado." };
  }
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!res.ok || body.error) {
    return { ok: false, motivo: body.error?.message ?? "A Meta recusou a resposta. Nada foi marcado como enviado." };
  }

  await admin.from("messages").insert({
    organization_id: input.organizationId,
    conversation_id: input.conversationId,
    channel_session_id: conversa.channel_session_id,
    contact_id: conversa.contact_id,
    direction: "outbound",
    status: "sent",
    type: "text",
    body: texto,
    sent_at: new Date().toISOString(),
    metadata: { resposta_privada: true, comment_id: commentId },
  });

  await admin
    .from("conversations")
    .update({
      metadata: { ...metadata, entrada: "comentario", resposta_privada: true },
    })
    .eq("id", input.conversationId)
    .eq("organization_id", input.organizationId);

  return { ok: true };
}
