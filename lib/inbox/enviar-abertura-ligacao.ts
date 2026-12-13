/**
 * Uma frase, e para. Não passa pelo envio do atendente: aquele caminho
 * pausa o automático. Aqui a linha sai como automação e a próxima mensagem
 * da pessoa segue o fluxo normal.
 *
 * Falha de envio não marca o contato: a próxima ligação perdida pode tentar.
 * O mesmo evento não tenta de novo, porque a inserção da chamada já é única.
 */
import { ABERTURA_LIGACAO } from "@/lib/agent-engine/pacing/defaults";
import {
  CHAVE_ABERTURA_NO_CONTATO,
  contagemDaHora,
  decidirAbertura,
  lerAbertura,
  pessoaNoComando,
  type MotivoSemAbertura,
} from "@/lib/inbox/abertura-ligacao";
import { logger } from "@/lib/logger";
import type { createAdminClient } from "@/lib/supabase/admin";
import { CHAVE_LIGACAO_PERDIDA } from "@/lib/waha/ligacao";
import { bareWaMessageId, parseWahaMessageId } from "@/lib/waha/message-id";
import { resolveWahaChatId, sendWAHA } from "@/lib/waha/send";

type Admin = ReturnType<typeof createAdminClient>;

const HORA_MS = 60 * 60 * 1000;

export type ResultadoAbertura = { enviou: boolean; motivo?: MotivoSemAbertura | "envio" | "contagem" };

function objeto(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

export async function tentarAberturaDeLigacao(
  admin: Admin,
  input: {
    organizationId: string;
    conversationId: string;
    contactId: string;
    sessionId: string;
    agora?: Date;
  },
): Promise<ResultadoAbertura> {
  const agora = input.agora ?? new Date();
  const orgId = input.organizationId;

  const { data: org, error: erroOrg } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();
  if (erroOrg || !org) return parar(orgId, "contagem");
  const config = lerAbertura(org.settings);
  if (!config.ligada) return { enviou: false, motivo: "desligado" };

  const [{ data: contato, error: erroContato }, { data: conversa, error: erroConversa }, { data: sessao }] =
    await Promise.all([
      admin
        .from("contacts")
        .select(
          "source_metadata, phone_number, wa_identity, wa_lid, is_blocked, is_anonymized, is_merged_into, force_human",
        )
        .eq("id", input.contactId)
        .eq("organization_id", orgId)
        .maybeSingle(),
      admin
        .from("conversations")
        .select("bot_silenced_until, assigned_to_user_id, is_group, metadata")
        .eq("id", input.conversationId)
        .eq("organization_id", orgId)
        .maybeSingle(),
      admin
        .from("channel_sessions")
        .select("waha_session_name")
        .eq("id", input.sessionId)
        .eq("organization_id", orgId)
        .maybeSingle(),
    ]);
  if (erroContato || erroConversa || !contato || !conversa) return parar(orgId, "contagem");

  const desde = new Date(agora.getTime() - HORA_MS).toISOString();
  const { data: recentes, error: erroRecentes } = await admin
    .from("messages")
    .select("sent_at")
    .eq("organization_id", orgId)
    .eq("metadata->>abertura_ligacao", "true")
    .gte("sent_at", desde)
    .order("sent_at", { ascending: false })
    .limit(ABERTURA_LIGACAO.tetoPorHora + 1);
  const contagem = contagemDaHora(Boolean(erroRecentes), recentes, agora);
  if (!contagem) return parar(orgId, "contagem");

  const { count: total, error: erroTotal } = await admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("conversation_id", input.conversationId);
  const { count: soChamada, error: erroChamada } = await admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("conversation_id", input.conversationId)
    .eq("metadata->>ligacao", "true");
  if (erroTotal || erroChamada) return parar(orgId, "contagem");
  // Esta função só roda depois de gravar a chamada. Se o filtro da chamada
  // não casar, ainda assim não conta essa linha como conversa anterior.
  const chamadas = Math.max(soChamada ?? 0, 1);
  const jaConversou = (total ?? 0) > chamadas;

  const metaContato = objeto(contato.source_metadata);
  const chatId = resolveWahaChatId({
    isGroup: conversa.is_group === true,
    groupChatId: null,
    phoneNumber: contato.phone_number,
    waIdentity: contato.wa_identity,
    waLid: contato.wa_lid,
  });
  const sessaoNome = sessao?.waha_session_name?.trim() || null;

  const decisao = decidirAbertura({
    ligada: true,
    perdida: true,
    jaEnviou: typeof metaContato?.[CHAVE_ABERTURA_NO_CONTATO] === "string",
    humano: pessoaNoComando({
      silenciadoAte: conversa.bot_silenced_until,
      atribuidoAUsuario: conversa.assigned_to_user_id,
      forcarHumano: contato.force_human === true,
      agora,
    }),
    grupo: conversa.is_group === true,
    bloqueado:
      contato.is_blocked === true || contato.is_anonymized === true || contato.is_merged_into != null,
    jaConversou,
    temEndereco: Boolean(chatId),
    temSessao: Boolean(sessaoNome),
    agora,
    aberturasNaUltimaHora: contagem.aberturas,
    msDesdeAUltima: contagem.msDesde,
    frases: config.frases,
    semente: input.contactId,
  });
  if (!decisao.enviar) return { enviou: false, motivo: decisao.motivo };
  if (!sessaoNome) return { enviou: false, motivo: "sem_sessao" };
  if (!chatId) return { enviou: false, motivo: "sem_endereco" };

  let resposta: unknown;
  try {
    resposta = await sendWAHA({ sessionName: sessaoNome, chatId, text: decisao.texto });
  } catch (err) {
    logger.warn("ligacao.abertura: envio falhou", {
      organization_id: orgId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "erro",
    });
    return { enviou: false, motivo: "envio" };
  }
  if (!resposta) return { enviou: false, motivo: "envio" };

  const marcadoEm = agora.toISOString();
  const { error: erroMarca } = await admin
    .from("contacts")
    .update({
      source_metadata: { ...(metaContato ?? {}), [CHAVE_ABERTURA_NO_CONTATO]: marcadoEm },
    })
    .eq("id", input.contactId)
    .eq("organization_id", orgId);
  if (erroMarca) {
    logger.warn("ligacao.abertura: contato nao gravou a marca", {
      organization_id: orgId,
      detail: erroMarca.message.slice(0, 160),
    });
  }

  const idExterno = idDoEnvio(resposta) ?? `abertura:${input.contactId}`;
  const { error: erroMsg } = await admin.from("messages").insert({
    organization_id: orgId,
    conversation_id: input.conversationId,
    channel_session_id: input.sessionId,
    contact_id: input.contactId,
    external_id: idExterno,
    type: "text",
    direction: "outbound",
    status: "sent",
    body: decisao.texto,
    sent_via: "automation",
    sent_at: marcadoEm,
    metadata: { abertura_ligacao: true },
  });
  if (erroMsg && erroMsg.code !== "23505") {
    logger.warn("ligacao.abertura: mensagem nao gravou", {
      organization_id: orgId,
      detail: erroMsg.message.slice(0, 160),
    });
  }

  const { error: erroCarimbo } = await admin.rpc("fn_mark_conversation_message" as never, {
    p_conv: input.conversationId,
    p_direction: "outbound",
    p_preview: decisao.texto,
    p_at: marcadoEm,
  } as never);
  if (erroCarimbo) {
    logger.warn("ligacao.abertura: carimbo falhou", {
      organization_id: orgId,
      detail: erroCarimbo.message.slice(0, 160),
    });
    const metaConversa = objeto(conversa.metadata) ?? {};
    if (CHAVE_LIGACAO_PERDIDA in metaConversa) {
      const resto = { ...metaConversa };
      delete resto[CHAVE_LIGACAO_PERDIDA];
      await admin
        .from("conversations")
        .update({ metadata: resto })
        .eq("id", input.conversationId)
        .eq("organization_id", orgId);
    }
  }

  return { enviou: true };
}

function parar(organizationId: string, motivo: "contagem"): ResultadoAbertura {
  logger.warn("ligacao.abertura: leitura falhou, nada saiu", { organization_id: organizationId });
  return { enviou: false, motivo };
}

function idDoEnvio(resposta: unknown): string | null {
  const id = parseWahaMessageId(resposta);
  if (!id) return null;
  const nu = bareWaMessageId(id).trim();
  return nu.length > 0 ? nu : null;
}
