/**
 * Mensagem que o webhook perdeu entra depois como histórico e o gatilho do
 * banco não emite `message.received`. Sem este acordar, a IA ignora o cliente.
 *
 * A janela era 15 minutos. Em 20/12/2026 o CRM ficou fora no deploy das 13:35,
 * o WhatsApp esgotou as 15 tentativas do webhook, e as mensagens das 13:36 só
 * entraram às 14:14 — 38 minutos depois. A janela curta deixou as duas
 * conversas mudas. Seis horas cobrem uma queda longa; a guarda que impede
 * acordar conversa velha é a ausência de resposta DEPOIS da mensagem, não o
 * relógio sozinho.
 */
import { aplicarEfeitosPosEntrada } from "@/lib/channels/pos-entrada";
import { logger } from "@/lib/logger";
import type { createAdminClient } from "@/lib/supabase/admin";
import { ehAvisoDeLigacao } from "@/lib/waha/ligacao";

type Admin = ReturnType<typeof createAdminClient>;

export const HISTORICO_SEM_RESPOSTA_MS = 6 * 60 * 60 * 1000;

export function historicoAindaCabeNaJanela(sentAt: string, agoraMs: number = Date.now()): boolean {
  const enviadaEm = new Date(sentAt).getTime();
  return Number.isFinite(enviadaEm) && agoraMs - enviadaEm <= HISTORICO_SEM_RESPOSTA_MS;
}

export async function conversaJaTeveRespostaDepois(
  admin: Admin,
  input: { organizationId: string; conversationId: string; sentAt: string },
): Promise<boolean> {
  const { data: depois } = await admin
    .from("messages")
    .select("id")
    .eq("organization_id", input.organizationId)
    .eq("conversation_id", input.conversationId)
    .eq("direction", "outbound")
    .gt("sent_at", input.sentAt)
    .limit(1);
  return (depois ?? []).length > 0;
}

export async function acordarHistoricoSemResposta(
  admin: Admin,
  input: {
    organizationId: string;
    conversationId: string;
    contactId: string;
    channelSessionId: string;
    messageId: string;
    sentAt: string;
    texto: string;
  },
): Promise<boolean> {
  if (!historicoAindaCabeNaJanela(input.sentAt)) return false;
  if (ehAvisoDeLigacao(input.texto)) return false;
  if (
    await conversaJaTeveRespostaDepois(admin, {
      organizationId: input.organizationId,
      conversationId: input.conversationId,
      sentAt: input.sentAt,
    })
  ) {
    return false;
  }

  try {
    await aplicarEfeitosPosEntrada(admin, {
      organizationId: input.organizationId,
      contactId: input.contactId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      channelSessionId: input.channelSessionId,
      texto: input.texto,
      nomeDoContato: null,
      requestId: `historico-recente:${input.messageId}`,
      origem: "waha_historico_recente",
    });
  } catch (err) {
    logger.warn("waha.ingest: historico recente não acordou o atendimento", {
      organization_id: input.organizationId,
      conversation_id: input.conversationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "erro",
    });
    return false;
  }

  await admin.from("agent_inbox_items").insert({
    organization_id: input.organizationId,
    kind: "other",
    severity: "warn",
    title: "Mensagem chegou durante queda do WhatsApp",
    body: "A mensagem entrou como histórico depois da reconexão e ainda estava sem resposta. O atendimento automático foi acordado.",
    ref_kind: "conversation",
    ref_id: input.conversationId,
  });
  return true;
}

/**
 * Recupera o que já foi gravado como histórico e ficou sem turno.
 * O ingest só acorda na hora em que a linha nasce; se a janela antiga
 * recusou, a mensagem continua no banco e ninguém volta nela.
 */
export async function acordarHistoricosPendentesDaOrg(
  admin: Admin,
  organizationId: string,
  agoraMs: number = Date.now(),
): Promise<number> {
  const { data: publicado } = await admin
    .from("ai_agent_versions")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("status", "published")
    .limit(1);
  if ((publicado ?? []).length === 0) return 0;

  const corte = new Date(agoraMs - HISTORICO_SEM_RESPOSTA_MS).toISOString();
  const { data: linhas } = await admin
    .from("messages")
    .select("id, conversation_id, contact_id, channel_session_id, sent_at, body")
    .eq("organization_id", organizationId)
    .eq("direction", "inbound")
    .eq("metadata->>historico", "true")
    .gte("sent_at", corte)
    .order("sent_at", { ascending: false })
    .limit(40);

  let acordadas = 0;
  const vistas = new Set<string>();
  for (const linha of linhas ?? []) {
    const conversationId = linha.conversation_id as string | null;
    const contactId = linha.contact_id as string | null;
    const channelSessionId = linha.channel_session_id as string | null;
    const sentAt = linha.sent_at as string | null;
    const texto = typeof linha.body === "string" ? linha.body : "";
    if (!conversationId || !contactId || !channelSessionId || !sentAt) continue;
    // Aviso de chamada é mais novo que a pergunta e não pode esconder a
    // mensagem de verdade, nem acordar a IA sozinho.
    if (ehAvisoDeLigacao(texto)) continue;
    if (vistas.has(conversationId)) continue;
    vistas.add(conversationId);

    const { data: jaAcordou } = await admin
      .from("agent_inbox_items")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("ref_kind", "conversation")
      .eq("ref_id", conversationId)
      .eq("title", "Mensagem chegou durante queda do WhatsApp")
      .gte("created_at", corte)
      .limit(1);
    if ((jaAcordou ?? []).length > 0) continue;

    const { data: conversa } = await admin
      .from("conversations")
      .select("bot_silenced_until, is_group, status")
      .eq("organization_id", organizationId)
      .eq("id", conversationId)
      .maybeSingle();
    if (!conversa || conversa.is_group === true) continue;
    const silencio = conversa.bot_silenced_until as string | null;
    if (silencio && Date.parse(silencio) > agoraMs) continue;

    const acordou = await acordarHistoricoSemResposta(admin, {
      organizationId,
      conversationId,
      contactId,
      channelSessionId,
      messageId: linha.id as string,
      sentAt,
      texto,
    });
    if (acordou) acordadas += 1;
  }
  return acordadas;
}
