/**
 * Core handlers para messages (list + send).
 *
 * Reusados por:
 *  - POST /api/v1/messages (sendMessageHandler)
 *  - GET  /api/v1/conversations/[id]/messages (listMessagesHandler)
 *  - MCP tools (S-13.04)
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { ApiError } from "@/lib/api/types";
import type { Actor, HandlerCtx } from "@/lib/api/handlers/types";
import { audit } from "@/lib/audit";
import {
  DEFAULT_CHANNEL_PROVIDER,
  getAdapter,
  resolveSessionRef,
  type ChannelSessionRef,
} from "@/lib/channels";
import { especieDoProvider } from "@/lib/channels/especie";
import { carregarConversaDoEnvio } from "@/lib/channels/select-conversa-envio";
import { conferirDefinicao } from "@/lib/channels/conferir-definicao";
import { CHANNEL_SESSION_REF_COLUMNS } from "@/lib/channels/session-ref";
import {
  escolherSessaoVivaParaEnvio,
  sessaoAindaPodeVoltar,
  sessaoEstaProntaParaEnvio,
  type SessaoParaEnvio,
} from "@/lib/channels/sessao-viva-para-envio";
import { rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { isMediaPathOwnedBy } from "@/lib/messaging/media/upload-validation";
import {
  buildVcard,
  normalizePhoneForDisplay,
  parseDialablePhone,
  phoneToWhatsappId,
} from "@/lib/messaging/contact-card";
import type { ListMessagesQuery, SendMessageInput } from "@/lib/schemas";
import { sendTemplateForSession } from "@/lib/channels/meta/send-template-for-session";
import { envioRespeitaComandoDaConversa, resolverIntencaoDeEnvio } from "@/lib/ai/execucao/intencao-de-envio";
import { assumirPeloEnvioHumano, SILENCIO_DURAVEL } from "@/lib/inbox/assumir-pelo-envio";
import { decisaoDeColisaoHumana } from "@/lib/inbox/colisao-humana";
import { decidirEnvioConversacional } from "@/lib/inbox/comando-da-conversa";
import { logger } from "@/lib/logger";
import { exigeConversaNoFunil } from "@/lib/auth/funil-da-conversa";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Message } from "@/lib/types/messaging";

type SB = SupabaseClient;

/**
 * Remove a linha que o WEBHOOK criou para a mensagem que ESTE envio acabou de
 * mandar — o "eco do próprio envio".
 *
 * A janela: a linha do envio nasce antes de falar com o canal (`queued`,
 * `external_id` NULL) e só recebe o id depois que o adapter volta. Todo envio
 * retorna pelo webhook como `fromMe=true`; o eco que chega nesse intervalo não
 * acha nada para casar e vira uma segunda linha com a mesma frase.
 *
 * POR QUE AQUI E NÃO NO WEBHOOK. Lá, a única coisa disponível para casar seria a
 * própria linha `queued` — e ela não carrega nada que a identifique como sendo
 * daquela mensagem. Casar por ela é casar por "existe um envio em voo nesta
 * conversa", o que vale para o eco e também para uma mensagem legítima que o
 * atendente digitou no celular enquanto o envio estava em voo: medido, esperado
 * 2 mensagens e obtido 1, com a do celular descartada. Seria o defeito do #108
 * de volta — e permanente, porque nada tira uma linha de `queued`.
 *
 * ATUALIZAÇÃO (issue #129): o cron `recover-stuck-messages` passou a existir
 * (`app/api/v1/cron/recover-stuck-messages/route.ts`), mas ele cobre `sending`,
 * não `queued` — e a diferença é deliberada. `queued` é estado de espera com
 * DONO: o agent-engine reagenda o job (`SEND_QUEUED_RETRY_MS`, 5 min por
 * padrão) enquanto a sessão do canal não está WORKING, e o watchdog redirige.
 * Um cron marcando `queued` como falha depois de 5 min brigaria com essa
 * retentativa e perderia mensagem que ia sair. `sending` não tem dono nenhum —
 * é ali que a linha morre em silêncio.
 *
 * Aqui não há ambiguidade: o canal acabou de devolver o id EXATO da mensagem que
 * mandamos. Casa por id, nunca por proximidade.
 *
 * QUAIS formas o mesmo id pode ter é conhecimento do CANAL, não de quem envia —
 * então os candidatos chegam prontos, de `adapter.echoExternalIds`. Um canal
 * simétrico não implementa o método e o chamador cai no próprio `externalId`.
 *
 * O escopo é deliberadamente estreito — mesma conversa e só o que nasceu de
 * `external_device`. O bare pode colidir entre mensagens diferentes (garantia do
 * WhatsApp, não nossa); restringir mantém o estrago de uma colisão dentro do
 * único lugar onde ela seria de fato a nossa mensagem, e impede de apagar linha
 * do próprio CRM.
 */
async function removerEcoDoProprioEnvio(
  supabase: SB,
  organizationId: string,
  conversationId: string,
  minhaLinhaId: string,
  externalId: string | null,
  candidatos: string[],
  mesmoId?: (stored: string, sent: string) => boolean,
): Promise<void> {
  if (!externalId || (candidatos.length === 0 && !mesmoId)) return;

  // BLINDADO DE PROPÓSITO. Esta chamada roda dentro do `try` do envio, e a
  // mensagem JÁ SAIU quando chegamos aqui: deixar uma exceção subir faria o
  // `catch` de baixo marcar como `failed` uma mensagem que o cliente recebeu —
  // trocar uma duplicata visível por um status mentiroso. O pior caso aceitável
  // é não conseguir remover, que é exatamente o mundo de antes desta função.
  try {
    // A lista de candidatos só conhece o chat para o qual NÓS mandamos. O eco
    // grava `true_<outro chat>_<cauda>` — @lid contra @c.us — e o `.in` não
    // acha. Lê as linhas de dispositivo desta conversa e casa pela cauda, que
    // é o id da mensagem. O recorte continua estreito: mesma conversa, só
    // `external_device`, nunca a linha que acabou de sair.
    const { data: ecos, error: leituraErr } = await supabase
      .from("messages")
      .select("id, external_id")
      .eq("organization_id", organizationId)
      .eq("conversation_id", conversationId)
      .eq("sent_via", "external_device")
      .neq("id", minhaLinhaId);
    if (leituraErr) {
      console.error("[messages.send] não consegui ler o eco do próprio envio", leituraErr.message);
      return;
    }
    const ids = ((ecos ?? []) as Array<{ id: string; external_id: string | null }>)
      .filter((r) => {
        if (!r.external_id) return false;
        if (candidatos.includes(r.external_id)) return true;
        return mesmoId ? mesmoId(r.external_id, externalId) : false;
      })
      .map((r) => r.id);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("messages")
      .delete()
      .eq("organization_id", organizationId)
      .eq("conversation_id", conversationId)
      .in("id", ids);
    if (error) console.error("[messages.send] não consegui remover o eco do próprio envio", error.message);
  } catch (err) {
    console.error("[messages.send] a remoção do eco lançou", err instanceof Error ? err.message : err);
  }
}

const MSG_COLS =
  "id, organization_id, conversation_id, channel_session_id, contact_id, external_id, type, direction, status, ack, error_code, error_message, body, media_url, media_mime, media_size_bytes, media_storage_path, media_derived_text, media_derived_status, sent_via, sent_by_user_id, sent_at, delivered_at, read_at, metadata, edited_at, revoked_at, reply_to_message_id, created_at";

function actorAuditPayload(actor: Actor): {
  actorUserId: string | null;
  metadataActor: Record<string, unknown>;
} {
  if (actor.type === "user") {
    return { actorUserId: actor.id, metadataActor: { actor_type: "user" } };
  }
  return {
    actorUserId: null,
    metadataActor: {
      actor_type: actor.type,
      actor_id: actor.id,
      ...(actor.type === "ai_agent" && actor.api_token_id
        ? { actor_api_token_id: actor.api_token_id }
        : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// list
// ---------------------------------------------------------------------------

interface MsgCursorPayload {
  sent_at: string;
  id: string;
}

function encodeMsgCursor(p: MsgCursorPayload): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}
function decodeMsgCursor(raw: string): MsgCursorPayload | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as MsgCursorPayload;
    if (typeof parsed.id !== "string" || typeof parsed.sent_at !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface ListMessagesResult {
  messages: Message[];
  cursor: string | null;
  has_more: boolean;
}

export async function listMessagesHandler(
  supabase: SB,
  ctx: HandlerCtx,
  conversationId: string,
  q: ListMessagesQuery,
): Promise<ListMessagesResult> {
  const { data: conversa, error: conversaErr } = await supabase
    .from("conversations")
    .select("id, contact_id")
    .eq("id", conversationId)
    .eq("organization_id", ctx.organization_id)
    .maybeSingle();
  if (conversaErr) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, conversaErr.message);
  }
  if (!conversa) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Conversa não encontrada.");
  }
  await exigeConversaNoFunil(ctx.organization_id, ctx.actor, conversa.contact_id, ctx.requestId);

  // A CONSULTA VAI DO MAIS NOVO PARA O MAIS VELHO — de propósito.
  //
  // Antes era `ascending: true`: a primeira página trazia as `limit` mensagens
  // MAIS ANTIGAS da conversa, e as novas ficavam atrás do cursor. Numa conversa
  // com mais mensagens que o limite (50, o padrão), o atendente simplesmente
  // NÃO VIA o que acabou de chegar — a tela travava num ponto do passado e não
  // se mexia mais, por mais que o cliente escrevesse.
  //
  // Medido numa instalação real: conversa com 64 mensagens: a tela parava na
  // #50 (16:15) e as 14 seguintes (16:20 → 16:48) eram invisíveis, embora
  // gravadas. E piora com o uso: quanto mais se conversa com alguém, mais
  // mensagens novas somem. Num CRM de WhatsApp, é a conversa mais importante
  // que fica pior.
  //
  // Chat lê de baixo para cima: o padrão certo é buscar as ÚLTIMAS N e paginar
  // para trás ao rolar. O cursor, portanto, passa a andar para o passado
  // (`lt`), e não mais para o futuro.
  let query = supabase
    .from("messages")
    .select(MSG_COLS)
    .eq("conversation_id", conversationId)
    .eq("organization_id", ctx.organization_id)
    .order("sent_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(q.limit + 1);

  if (q.cursor) {
    const c = decodeMsgCursor(q.cursor);
    if (!c) {
      throw new ApiError(400, "invalid_cursor", undefined, ctx.requestId, "Cursor inválido.");
    }
    query = query.or(`sent_at.lt.${c.sent_at},and(sent_at.eq.${c.sent_at},id.lt.${c.id})`);
  }

  const { data, error } = await query;
  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }

  const rows = (data ?? []) as unknown as Message[];
  const hasMore = rows.length > q.limit;
  const page = hasMore ? rows.slice(0, q.limit) : rows;

  // Em ordem decrescente, o ÚLTIMO da página é o mais antigo dela — é dele que
  // sai o cursor, porque a próxima página é a que vem ANTES no tempo.
  const oldest = page[page.length - 1];
  const cursor =
    hasMore && oldest ? encodeMsgCursor({ sent_at: oldest.sent_at, id: oldest.id }) : null;

  // A RESPOSTA continua cronológica (antigo → novo), igual a antes: o consumidor
  // renderiza de cima para baixo sem mudar nada. O que mudou foi QUAIS mensagens
  // entram na página, não a ordem em que saem.
  return { messages: page.slice().reverse(), cursor, has_more: hasMore };
}

// ---------------------------------------------------------------------------
// send
// ---------------------------------------------------------------------------

function previewFrom(input: {
  body?: string;
  media_url?: string;
  media_storage_path?: string;
  type?: string;
}): string {
  if (input.body) return input.body.slice(0, 280);
  if (input.media_url || input.media_storage_path) return `[${input.type ?? "media"}]`;
  return "";
}

/**
 * Atendente respondeu pelo Inbox → assume o atendimento. O silêncio é
 * DURÁVEL (`infinity`), o mesmo do botão Assumir. A janela de 5 minutos que
 * morava aqui devolvia a IA sozinha; isso acabou. A volta é só Devolver.
 */

export async function sendMessageHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: SendMessageInput,
): Promise<Message> {
  // O SELECT nomeia colunas que um clone pode ainda não ter (0106 archived_at,
  // 0201 twilio_from). Pedir direto derruba TODO envio com 42703 ANTES do
  // INSERT — toast internal_error, zero linha, celular ainda manda. Sem a
  // coluna o valor não existe: repetir sem ela é o resultado exato.
  const { data: conv, error: convErr } = await carregarConversaDoEnvio(
    supabase,
    input.conversation_id,
  );

  if (convErr) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, convErr.message ?? undefined);
  }
  if (!conv) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Conversa não encontrada.");
  }
  await exigeConversaNoFunil(
    ctx.organization_id,
    ctx.actor,
    (conv as { contact_id?: string | null }).contact_id ?? null,
    ctx.requestId,
  );

  type Joined = {
    id: string;
    organization_id: string;
    contact_id: string;
    channel_session_id: string;
    is_group: boolean;
    group_chat_id: string | null;
    status: string | null;
    assigned_to_user_id: string | null;
    assignee_kind: string | null;
    bot_silenced_until: string | null;
    /** Thread do provider, quando ele endereça por thread própria (migration 0132). */
    provider_conversation_id: string | null;
    contacts: {
      phone_number: string | null;
      wa_identity: string | null;
      wa_lid: string | null;
      is_blocked: boolean;
      force_human?: boolean | null;
    } | null;
    channel_sessions: (ChannelSessionRef & {
      id?: string;
      status: string;
      phone_number?: string | null;
      archived_at?: string | null;
    }) | null;
  };
  const c = conv as unknown as Joined;

  if (
    !c.channel_sessions ||
    !sessaoEstaProntaParaEnvio({
      id: c.channel_session_id,
      status: c.channel_sessions.status,
      phone_number: c.channel_sessions.phone_number,
      archived_at: c.channel_sessions.archived_at,
    })
  ) {
    const { data: irmas } = await supabase
      .from("channel_sessions")
      .select(`id, status, phone_number, archived_at, ${CHANNEL_SESSION_REF_COLUMNS}`)
      .eq("organization_id", c.organization_id);
    const atual: SessaoParaEnvio = {
      id: c.channel_session_id,
      status: c.channel_sessions?.status ?? null,
      phone_number: c.channel_sessions?.phone_number ?? null,
      archived_at: c.channel_sessions?.archived_at ?? null,
    };
    const viva = escolherSessaoVivaParaEnvio(atual, (irmas ?? []) as SessaoParaEnvio[]);
    if (viva && viva.id !== c.channel_session_id) {
      const escolhida = (irmas ?? []).find((s) => (s as { id: string }).id === viva.id) as
        | (Joined["channel_sessions"] & { id: string })
        | undefined;
      if (escolhida) {
        await supabase
          .from("conversations")
          .update({
            channel_session_id: escolhida.id,
            updated_at: new Date().toISOString(),
          })
          .eq("id", c.id)
          .eq("organization_id", c.organization_id);
        c.channel_session_id = escolhida.id;
        c.channel_sessions = escolhida;
      }
    }
  }

  if (c.contacts?.is_blocked) {
    throw new ApiError(
      403,
      "forbidden",
      undefined,
      ctx.requestId,
      "Contato bloqueou o atendimento.",
    );
  }

  // Intenção explícita. `webhook_source` sozinho NÃO é privilégio operacional.
  const intent = resolverIntencaoDeEnvio(ctx);
  if (envioRespeitaComandoDaConversa(intent)) {
    const comando = decidirEnvioConversacional({
      status: c.status ?? "open",
      assigned_to_user_id: c.assigned_to_user_id,
      assignee_kind: c.assignee_kind,
      bot_silenced_until: c.bot_silenced_until,
      force_human: c.contacts?.force_human,
      is_blocked: c.contacts?.is_blocked,
    });
    if (!comando.permitido) {
      throw new ApiError(409, "state_conflict", undefined, ctx.requestId, comando.motivo);
    }
  }

  // Humano no Inbox = comando durável ANTES do POST ao canal. Sem isto a IA
  // que já estava gerando vence a corrida: o silêncio só nascia no update
  // de depois, e o last-second do before-send lia o estado velho.
  if (ctx.actor.type === "user") {
    const colisao = decisaoDeColisaoHumana({
      viewerUserId: ctx.actor.id,
      assignedToUserId: c.assigned_to_user_id,
    });
    if (!colisao.podeEnviar) {
      throw new ApiError(
        403,
        "forbidden",
        undefined,
        ctx.requestId,
        "Esta conversa pertence a outro atendente. Assuma o atendimento para responder.",
      );
    }
    try {
      if (input.assumir !== false) {
        await assumirPeloEnvioHumano({
          supabase,
          organizationId: c.organization_id,
          conversationId: c.id,
          contactId: c.contact_id,
          assignedToUserId: c.assigned_to_user_id,
          actor: ctx.actor,
        });
      }
    } catch (err) {
      // O comentário do claim já diz: o envio não pode falhar por isto.
      // Sem o try, um throw em createAdminClient() (default-arg fora do
      // catch da invalidação) virava toast internal_error com request_id
      // e sem linha de mensagem.
      logger.warn("[messages.send] assumir pelo envio não pode derrubar o POST", {
        conversation_id: c.id,
        request_id: ctx.requestId,
        detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
      });
    }
  }

  if (input.media_storage_path && !isMediaPathOwnedBy(input.media_storage_path, c.organization_id, c.id)) {
    throw new ApiError(
      422,
      "invalid_media_path",
      undefined,
      ctx.requestId,
      "media_storage_path fora da conversa.",
    );
  }

  let outboundBody = input.body ?? null;
  let outboundMetadata: Record<string, unknown> = { ...(input.metadata ?? {}) };

  if (input.type === "contact") {
    const sharedId = input.metadata?.shared_contact_id;
    const inline = input.metadata?.shared_contact;

    if (typeof sharedId === "string" && sharedId.length > 0) {
      const { data: shared, error: sharedErr } = await supabase
        .from("contacts")
        .select("id, display_name, name, phone_number, is_anonymized, is_blocked")
        .eq("id", sharedId)
        .eq("organization_id", ctx.organization_id)
        .maybeSingle();
      if (sharedErr) {
        throw new ApiError(500, "internal_error", undefined, ctx.requestId, sharedErr.message);
      }
      if (!shared) {
        throw new ApiError(404, "not_found", undefined, ctx.requestId, "Contato não encontrado.");
      }
      const row = shared as {
        id: string;
        display_name: string | null;
        name: string | null;
        phone_number: string | null;
        is_anonymized: boolean;
        is_blocked: boolean;
      };
      if (row.is_anonymized) {
        throw new ApiError(
          422,
          "contact_anonymized",
          undefined,
          ctx.requestId,
          "Contato anonimizado não pode ser compartilhado.",
        );
      }
      if (!row.phone_number) {
        throw new ApiError(
          422,
          "missing_phone_number",
          undefined,
          ctx.requestId,
          "Contato sem telefone para envio como cartão.",
        );
      }
      const displayName = rotuloDoContato(row);
      outboundBody = displayName;
      outboundMetadata = {
        ...outboundMetadata,
        shared_contact: {
          contact_id: row.id,
          name: displayName,
          phone_number: row.phone_number,
        },
      };
    } else if (inline && typeof inline === "object" && !Array.isArray(inline)) {
      const o = inline as Record<string, unknown>;
      const rawPhone = typeof o.phone_number === "string" ? o.phone_number : "";
      const phone = parseDialablePhone(rawPhone);
      if (!phone) {
        throw new ApiError(
          422,
          "invalid_payload",
          undefined,
          ctx.requestId,
          "Telefone inválido para envio como cartão.",
        );
      }
      const nameRaw = typeof o.name === "string" ? o.name.trim() : "";
      const displayName = nameRaw || phone;
      outboundBody = displayName;
      outboundMetadata = {
        ...outboundMetadata,
        shared_contact: { name: displayName, phone_number: phone },
      };
    } else {
      throw new ApiError(
        422,
        "invalid_payload",
        undefined,
        ctx.requestId,
        "Informe metadata.shared_contact_id ou metadata.shared_contact com telefone.",
      );
    }
  }

  const now = new Date().toISOString();
  // ─── A CITAÇÃO, e a checagem que ela obriga ────────────────────────────────
  //
  // O id da citada vem do CLIENTE. Sem confirmar que ela é da MESMA conversa,
  // alguém poderia citar uma mensagem de outra conversa — e a citação é
  // renderizada com o texto, então isso vaza conteúdo de um atendimento para
  // dentro de outro. O filtro de conversa é o que fecha isso; o de organização
  // vem de brinde por `conversation_id` já ser desta org.
  //
  // Recusar em silêncio (citar nada) seria pior que recusar alto: quem clicou
  // "responder" veria a mensagem sair sem o fio e não saberia por quê.
  let citada: { id: string; external_id: string | null } | null = null;
  if (input.reply_to_message_id) {
    const { data: alvo } = await supabase
      .from("messages")
      .select("id, external_id")
      .eq("id", input.reply_to_message_id)
      .eq("organization_id", ctx.organization_id)
      .eq("conversation_id", c.id)
      .maybeSingle();

    if (!alvo) {
      throw new ApiError(
        422,
        "validation_error",
        undefined,
        ctx.requestId,
        "A mensagem citada não é desta conversa.",
      );
    }
    citada = alvo as { id: string; external_id: string | null };
  }

  const insertRow = {
    organization_id: c.organization_id,
    // Guardado mesmo quando o canal não sabe citar: o fio existe no NOSSO
    // histórico de qualquer jeito, e é o que a tela desenha.
    reply_to_message_id: citada?.id ?? null,
    conversation_id: c.id,
    channel_session_id: c.channel_session_id,
    contact_id: c.contact_id,
    type: input.type,
    direction: "outbound" as const,
    status: "queued",
    body: input.body ?? null,
    media_url: input.media_url ?? null,
    media_mime: input.media_mime ?? null,
    media_storage_path: input.media_storage_path ?? null,
    media_size_bytes: input.media_size_bytes ?? null,
    sent_via: ctx.actor.type !== "user" ? ("ai" as const) : ("user" as const),
    sent_by_user_id: ctx.actor.type === "user" ? ctx.actor.id : null,
    sent_at: now,
    metadata: {
      ...(input.metadata ?? {}),
      ...(ctx.actor.type === "ai_agent" ? { ai_actor_id: ctx.actor.id } : {}),
    },
  };

  const { data: created, error: insErr } = await supabase
    .from("messages")
    .insert(insertRow)
    .select(MSG_COLS)
    .single();

  if (insErr || !created) {
    throw new ApiError(
      500,
      "internal_error",
      undefined,
      ctx.requestId,
      insErr?.message ?? "insert_failed",
    );
  }
  let message = created as unknown as Message;

  // O canal vem da SESSÃO (migration 0087), não de um literal. O fallback só
  // alcança o caso em que o embed não trouxe a sessão — impossível hoje
  // (`conversations.channel_session_id` é NOT NULL com FK ON DELETE RESTRICT),
  // e ainda assim mantido para não trocar o desfecho desse ramo defensivo.
  const adapter = getAdapter(c.channel_sessions?.provider ?? DEFAULT_CHANNEL_PROVIDER);
  const chatId = adapter.resolveRecipient({
    isGroup: c.is_group,
    groupChatId: c.group_chat_id,
    phoneNumber: c.contacts?.phone_number,
    waIdentity: c.contacts?.wa_identity,
    waLid: c.contacts?.wa_lid,
  });

  if (c.channel_sessions?.archived_at) {
    // Canal ARQUIVADO = canal excluído pelo usuário: a sessão já foi deslogada e
    // removida do transporte, e a credencial do canal oficial já foi revogada. É a
    // promessa da migration 0106 ("não é mais elegível para envio") virando
    // comportamento.
    //
    // `failed` e não `queued` de propósito: fila implica "vai sair quando der", e
    // por este canal não vai sair nunca. Falha com código é o que aparece na tela
    // e é o que o ledger do agente lê como desfecho TERMINAL — em `queued` o
    // follow-up ficaria retentando contra um número que não existe mais.
    // Vem ANTES de `isConfigured`: um canal excluído não espera configuração.
    const { data: updated } = await supabase
      .from("messages")
      .update({
        status: "failed",
        error_code: "channel_archived",
        error_message: "Este número foi excluído da Central de Conexões.",
      })
      .eq("id", message.id)
      .select(MSG_COLS)
      .maybeSingle();
    if (updated) message = updated as unknown as Message;
  } else if (!adapter.isConfigured()) {
    const { data: updated } = await supabase
      .from("messages")
      .update({
        metadata: { ...(message.metadata ?? {}), queued_reason: adapter.codes.notConfigured },
      })
      .eq("id", message.id)
      .select(MSG_COLS)
      .maybeSingle();
    if (updated) message = updated as unknown as Message;
  } else if (!chatId) {
    const { data: updated } = await supabase
      .from("messages")
      .update({
        status: "failed",
        error_code: "missing_phone_number",
        error_message:
          especieDoProvider(c.channel_sessions?.provider) === "direct"
            ? "Contato sem identidade do Instagram para envio."
            : "Contato sem telefone para envio WhatsApp.",
      })
      .eq("id", message.id)
      .select(MSG_COLS)
      .maybeSingle();
    if (updated) message = updated as unknown as Message;
  } else if (
    !c.channel_sessions ||
    !sessaoEstaProntaParaEnvio({
      id: c.channel_session_id,
      status: c.channel_sessions.status,
      phone_number: c.channel_sessions.phone_number,
      archived_at: c.channel_sessions.archived_at,
    })
  ) {
    if (sessaoAindaPodeVoltar(c.channel_sessions?.status)) {
      const { data: updated } = await supabase
        .from("messages")
        .update({
          metadata: {
            ...(message.metadata ?? {}),
            queued_reason: "channel_session_not_working",
          },
        })
        .eq("id", message.id)
        .select(MSG_COLS)
        .maybeSingle();
      if (updated) message = updated as unknown as Message;
    } else {
      const { data: updated } = await supabase
        .from("messages")
        .update({
          status: "failed",
          error_code: "channel_session_not_working",
          error_message:
            "Este atendimento é de um número que não está mais conectado. Abra uma conversa nova no número atual.",
        })
        .eq("id", message.id)
        .select(MSG_COLS)
        .maybeSingle();
      if (updated) message = updated as unknown as Message;
    }
  } else {
    try {
      // O que separa mídia de texto é a presença de `media` no envelope — o
      // adapter preserva o mesmo branch (e a mesma mensagem de erro de cada
      // método) do outro lado do seam.
      let externalId: string | null;
      if (input.type === "template") {
        // Template é caminho próprio: não passa pelo `adapter.send` (que fala em
        // texto/mídia) porque o payload da plataforma é outro — e porque o envio
        // exige checar o contrato ANTES de sair (bind vigente, valores completos),
        // coisa que só faz sentido para template.
        //
        // Mas quem SABE falar template é o adapter, quando sabe. Antes disto a
        // linha de baixo era o único caminho, e ela lê `META_PHONE_NUMBER_ID` e
        // `META_SYSTEM_USER_TOKEN` do ambiente: template de QUALQUER canal saía
        // pelo número da Meta, com o token da Meta. Para o canal intermediado
        // isso não é falha de envio — é a mensagem saindo pelo número ERRADO
        // para o cliente certo, e ninguém percebe porque ela sai.
        // ─── Pré-voo ANTES de escolher transporte ──────────────────────────
        //
        // Vale para os dois caminhos, e é por isso que está aqui e não dentro
        // de um deles: a definição aprovada é contrato da plataforma, não
        // característica do transporte. O caminho de baixo já conferia; o
        // adapter postava direto, e um parâmetro a mais virava `400` cru em vez
        // de "falta o valor {{2}}".
        await conferirDefinicao(supabase, {
          organizationId: ctx.organization_id,
          // A conexão dona da definição: dois números têm modelos diferentes, e
          // conferir a do número errado aprovaria um envio que a plataforma
          // recusa. `null` só em base anterior à 0144.
          channelSessionId: c.channel_session_id ?? null,
          name: input.template_name ?? "",
          language: input.template_language ?? "",
          values: input.template_values ?? {},
        });

        externalId = adapter.sendTemplate
          ? (
              await adapter.sendTemplate({
                organizationId: ctx.organization_id,
                sessionRef: resolveSessionRef(c.channel_sessions),
                to: chatId,
                providerConversationId: c.provider_conversation_id,
                name: input.template_name ?? "",
                language: input.template_language ?? "",
                values: input.template_values ?? {},
              })
            ).externalId
          : await sendTemplateForSession(supabase, {
              organizationId: ctx.organization_id,
              to: chatId,
              name: input.template_name ?? "",
              language: input.template_language ?? "",
              values: input.template_values ?? {},
            });
      } else if (input.media_storage_path) {
        // Storage-first: signed URL curta só pro canal baixar (nunca base64).
        const admin = createAdminClient();
        const { data: signed, error: signErr } = await admin.storage
          .from("whatsapp-media")
          .createSignedUrl(input.media_storage_path, 600);
        if (signErr || !signed?.signedUrl) {
          throw new Error(`storage_sign_failed: ${signErr?.message ?? "no_url"}`);
        }
        const filename = input.media_storage_path.split("/").pop() ?? undefined;
        ({ externalId } = await adapter.send({
          organizationId: ctx.organization_id,
          sessionRef: resolveSessionRef(c.channel_sessions),
          to: chatId,
          providerConversationId: c.provider_conversation_id,
          kind: input.type,
          media: {
            url: signed.signedUrl,
            mime: input.media_mime ?? "application/octet-stream",
            filename,
            // Nota de voz no WhatsApp não carrega legenda textual no transporte;
            // `messages.body` preserva a transcrição visível na Inbox do CRM.
            caption: input.type === "audio" ? null : (input.body ?? null),
          },
          // O id que a PLATAFORMA conhece, lido da linha citada agora — não uma
          // cópia guardada no envio, que poderia divergir da linha.
          replyToExternalId: citada?.external_id ?? null,
        }));
      } else if (input.type === "contact") {
        const sc = outboundMetadata.shared_contact as
          | { name: string; phone_number: string }
          | undefined;
        if (!sc?.phone_number) {
          throw new Error("contact_payload_missing");
        }
        // O envelope leva o cartão em formato AGNÓSTICO (vCard é formato, não
        // provider). Quem traduz para o payload do transporte é o adapter — o
        // de QR inclusive REESCREVE `whatsappId` e `vcard` depois de resolver o
        // wa_id real, então montá-los aqui com o nome do provider seria, além
        // de proibido pelo invariante 1, trabalho jogado fora.
        const telefone = normalizePhoneForDisplay(sc.phone_number);
        const nome = sc.name?.trim() || telefone;
        ({ externalId } = await adapter.send({
          organizationId: ctx.organization_id,
          sessionRef: resolveSessionRef(c.channel_sessions),
          to: chatId,
          providerConversationId: c.provider_conversation_id,
          kind: "contact",
          body: outboundBody ?? nome,
          contact: {
            fullName: nome,
            phoneNumber: telefone,
            whatsappId: phoneToWhatsappId(telefone),
            vcard: buildVcard(nome, telefone),
          },
        }));
      } else {
        ({ externalId } = await adapter.send({
          organizationId: ctx.organization_id,
          sessionRef: resolveSessionRef(c.channel_sessions),
          to: chatId,
          providerConversationId: c.provider_conversation_id,
          kind: input.type,
          body: input.body ?? "",
          replyToExternalId: citada?.external_id ?? null,
        }));
      }
      await removerEcoDoProprioEnvio(
        supabase,
        ctx.organization_id,
        c.id,
        message.id,
        externalId,
        externalId ? (adapter.echoExternalIds?.({ externalId, recipient: chatId }) ?? [externalId]) : [],
        adapter.mesmoExternalId,
      );
      const { data: updated } = await supabase
        .from("messages")
        .update({
          status: "sent",
          external_id: externalId,
          ack: 0,
          // Colunas só do template — é o que responde custo e conformidade de
          // janela depois, sem varrer jsonb.
          ...(input.type === "template"
            ? { template_name: input.template_name, template_language: input.template_language }
            : {}),
        })
        .eq("id", message.id)
        .select(MSG_COLS)
        .maybeSingle();
      if (updated) message = updated as unknown as Message;
    } catch (err) {
      const msg = err instanceof Error ? err.message : adapter.codes.unknownError;
      // `storage_sign_failed` fica literal: é falha do NOSSO Storage, não do
      // canal — a URL assinada é montada antes de qualquer coisa tocar o adapter.
      const code = msg.startsWith("storage_sign_failed")
        ? "storage_sign_failed"
        : adapter.codes.sendFailed;

      // Falta de CREDENCIAL não é falha desta mensagem: é canal ainda não
      // conectado, e o desfecho certo é `queued` — a mesma coisa que o ramo de
      // `!isConfigured()` acima grava. Marcar `failed` mandaria o follow-up
      // desistir de uma mensagem que sai sozinha assim que alguém conectar.
      //
      // Este ramo existe porque nem todo canal consegue responder `isConfigured`
      // com honestidade: quando a credencial mora na SESSÃO (conta conectada
      // pela tela) e não no ambiente, um método SÍNCRONO não tem como saber, e
      // responder "não configurado" travaria em `queued` um canal que funciona.
      // Quem sabe é `send()`, que pode consultar o banco — então ele lança, e a
      // tradução do desfecho acontece aqui.
      if (msg.startsWith(adapter.codes.notConfigured)) {
        const { data: emFila } = await supabase
          .from("messages")
          .update({
            metadata: { ...(message.metadata ?? {}), queued_reason: adapter.codes.notConfigured },
          })
          .eq("id", message.id)
          .select(MSG_COLS)
          .maybeSingle();
        if (emFila) message = emFila as unknown as Message;
        return message;
      }

      const { data: updated } = await supabase
        .from("messages")
        .update({
          status: "failed",
          error_code: code,
          error_message: msg,
        })
        .eq("id", message.id)
        .select(MSG_COLS)
        .maybeSingle();
      if (updated) message = updated as unknown as Message;
    }
  }

  const conversationUpdate: {
    last_outbound_at: string;
    last_message_at: string;
    last_message_preview: string;
    unread_count_for_assignee: number;
    bot_silenced_until?: string;
  } = {
    last_outbound_at: now,
    last_message_at: now,
    last_message_preview: previewFrom({
      body: input.body,
      media_url: input.media_url,
      media_storage_path: input.media_storage_path,
      type: input.type,
    }),
    // Resposta humana/CRM zera pendências — espelha fn_mark_conversation_message
    // outbound, que o envio pelo CRM não chama (só atualiza colunas à mão).
    unread_count_for_assignee: 0,
  };
  if (ctx.actor.type === "user") {
    conversationUpdate.bot_silenced_until = SILENCIO_DURAVEL;
  }

  await supabase.from("conversations").update(conversationUpdate).eq("id", c.id);

  // Envio pelo CRM não passa por `fn_mark_conversation_message` — carimba o
  // contato aqui para /app/contacts refletir a resposta (migration 0162).
  //
  // O `organization_id` entra explícito, e não é redundância: este handler
  // também é chamado pelo agent-engine com o client de SERVICE ROLE, que
  // BYPASSA RLS (`lib/agent-engine/edge/crm/mcp-client.ts` diz isso no próprio
  // cabeçalho: "todo uso filtra organization_id manualmente"). Sem o filtro, a
  // única coisa entre esta escrita e outro tenant seria a confiança em
  // `c.contact_id` — e o anti-pattern nº 10 do CLAUDE.md existe justamente
  // porque essa confiança já falhou antes.
  await supabase
    .from("contacts")
    .update({ last_activity_at: now })
    .eq("id", c.contact_id)
    .eq("organization_id", c.organization_id);

  const a = actorAuditPayload(ctx.actor);
  await audit({
    action: "message.sent",
    actorUserId: a.actorUserId,
    organizationId: c.organization_id,
    resourceType: "message",
    resourceId: message.id,
    requestId: ctx.requestId,
    metadata: { ...a.metadataActor, status: message.status, type: message.type },
  });

  await supabase
    .rpc("emit_event", {
      p_event_type: "message.sent",
      p_entity_kind: "message",
      p_entity_id: message.id,
      p_payload: { status: message.status, conversation_id: c.id },
      p_metadata: { request_id: ctx.requestId, ...a.metadataActor },
      p_organization_id: c.organization_id,
    })
    .then(({ error }) => {
      if (error) console.error("[messages.send] emit_event failed", error.message);
    });

  if (message.status === "sent" && !c.is_group) {
    void import("@/lib/assessor/avisar")
      .then(({ avisarAssessorCopiaDaMensagem }) =>
        avisarAssessorCopiaDaMensagem(createAdminClient(), {
          organizationId: c.organization_id,
          contactId: c.contact_id,
          conversationId: c.id,
          messageId: message.id,
          texto: input.body ?? message.body ?? null,
          tipo: input.type,
          lado: ctx.actor.type === "user" ? "equipe" : "ia",
          nomeDoContato: null,
        }),
      )
      .catch(() => {});
  }

  return message;
}
