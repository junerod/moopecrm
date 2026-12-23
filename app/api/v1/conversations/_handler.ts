/**
 * Core handlers para /api/v1/conversations.
 *
 * Reusados pelo Route Handler REST e por MCP tools (S-13.03/04).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { ApiError } from "@/lib/api/types";
import type { Actor, HandlerCtx } from "@/lib/api/handlers/types";
import { audit } from "@/lib/audit";
import { conversasVisiveisPeloFunil, exigeConversaNoFunil } from "@/lib/auth/funil-da-conversa";
import { conversaAguardaResposta } from "@/lib/inbox/aguardando-resposta";
import { corteDaFila } from "@/lib/inbox/corte-da-fila";
import { CONVERSATION_TERMINAL_STATUSES } from "@/lib/schemas";
import { CHAVE_LIGACAO_PERDIDA } from "@/lib/waha/ligacao";
import type {
  ListConversationsQuery,
  PatchConversationInput,
} from "@/lib/schemas";
import type { Conversation } from "@/lib/types/messaging";

type SB = SupabaseClient;

const CONTACT_EMBED =
  "id, display_name, name, phone_number, is_anonymized, tags, is_blocked, avatar_storage_path, force_human, source_metadata, papel, crm_leads(id,status,temperatura,stage_id,crm_stages(id,name)), demandas(proximo_passo,proximo_passo_em,estado)";

const SELECT_COLS = `
  id, organization_id, contact_id, channel_session_id, channel, status,
  status_changed_at, assigned_to_user_id, assignee_kind, assigned_at, last_inbound_at,
  last_outbound_at, last_message_at, last_message_preview,
  unread_count_for_assignee, is_group, group_chat_id, tags, metadata,
  snooze_until, created_at, updated_at,
  bot_silenced_until, last_handoff_at,
  contacts:contact_id (${CONTACT_EMBED}),
  channel_sessions:channel_session_id (phone_number, display_name, provider)
`;

function selectDaLista(comInner: boolean): string {
  const contacts = comInner
    ? `contacts:contact_id!inner(${CONTACT_EMBED})`
    : `contacts:contact_id (${CONTACT_EMBED})`;
  return `
  id, organization_id, contact_id, channel_session_id, channel, status,
  status_changed_at, assigned_to_user_id, assignee_kind, assigned_at, last_inbound_at,
  last_outbound_at, last_message_at, last_message_preview,
  unread_count_for_assignee, is_group, group_chat_id, tags, metadata,
  snooze_until, created_at, updated_at,
  bot_silenced_until, last_handoff_at,
  ${contacts},
  channel_sessions:channel_session_id (phone_number, display_name, provider)
`;
}

interface CursorPayload {
  sort: string | null;
  id: string;
}

function encodeCursor(p: CursorPayload): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}
function decodeCursor(raw: string): CursorPayload | null {
  try {
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as CursorPayload & { last_message_at?: string | null };
    if (typeof parsed.id !== "string") return null;
    // `last_message_at` é o nome legado do campo de ordenação (cursores em voo
    // durante deploy); `sort` é o genérico atual (default OU fila).
    const sort = parsed.sort ?? parsed.last_message_at ?? null;
    return { sort, id: parsed.id };
  } catch {
    return null;
  }
}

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

export interface ListConversationsResult {
  conversations: Conversation[];
  cursor: string | null;
  has_more: boolean;
}

export async function listConversationsHandler(
  supabase: SB,
  ctx: HandlerCtx,
  q: ListConversationsQuery,
): Promise<ListConversationsResult> {
  // Fila (assigned_to=unassigned) e quem espera resposta: ordena por TEMPO DE
  // ESPERA — quem espera há mais tempo primeiro. `last_inbound_at` = última
  // mensagem do cliente = "há quanto tempo aguarda resposta" (não `created_at`,
  // que pode ser uma conversa antiga reaberta). Demais visões: por atividade
  // recente (last_message_at desc).
  const isQueue =
    q.assigned_to === "unassigned" || q.ligacao_perdida === true || q.awaiting_reply === true;
  const sortCol = isQueue ? "last_inbound_at" : "last_message_at";
  const asc = isQueue;
  const filtraPapel = Boolean(q.papel && q.papel !== "todos");

  const montar = (cursorRaw: string | undefined, limite: number) => {
    let query = supabase
      .from("conversations")
      .select(selectDaLista(filtraPapel))
      .eq("organization_id", ctx.organization_id)
      .order(sortCol, { ascending: asc, nullsFirst: false })
      .order("id", { ascending: asc })
      .limit(limite);
    query = aplicarFiltrosDaLista(query, ctx, q, filtraPapel);
    if (cursorRaw) {
      query = aplicarCursorDaLista(query, cursorRaw, sortCol, asc, ctx.requestId);
    }
    return query;
  };

  // Só a fila. Minhas, Todas e Fechadas continuam com quem entrou antes do dia.
  let desdeDaFila: string | null = null;
  if (q.assigned_to === "unassigned") {
    const corte = await corteDaFila(supabase, ctx.organization_id);
    desdeDaFila = corte.desde;
  }

  const buscar = async (cursorRaw: string | undefined, limite: number) => {
    let query = montar(cursorRaw, limite);
    if (desdeDaFila) query = query.gte("created_at", desdeDaFila);
    const { data, error } = await query;
    if (error) {
      throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
    }
    return (data ?? []) as unknown as Conversation[];
  };

  // PostgREST não compara last_outbound_at com last_inbound_at. Sem varrer, a
  // página corta em last_message_at e quem espera resposta some no meio da
  // lista — o modo mais comum de perder o lead na análise.
  let page: Conversation[];
  let hasMore: boolean;
  if (q.awaiting_reply) {
    const LOTE = 100;
    const TETO_LOTES = 20;
    const esperando: Conversation[] = [];
    let cursorInterno = q.cursor;
    let esgotou = false;
    for (let lote = 0; lote < TETO_LOTES && esperando.length <= q.limit; lote++) {
      const rows = await buscar(cursorInterno, LOTE);
      if (rows.length === 0) {
        esgotou = true;
        break;
      }
      for (const row of rows) {
        if (conversaAguardaResposta(row)) esperando.push(row);
        if (esperando.length > q.limit) break;
      }
      const ultima = rows[rows.length - 1]!;
      cursorInterno = encodeCursor({
        sort: (ultima[sortCol] as string | null) ?? null,
        id: ultima.id,
      });
      if (rows.length < LOTE) {
        esgotou = true;
        break;
      }
    }
    hasMore = esperando.length > q.limit || (!esgotou && esperando.length === q.limit);
    page = esperando.slice(0, q.limit);
  } else {
    const rows = await buscar(q.cursor, q.limit + 1);
    hasMore = rows.length > q.limit;
    page = hasMore ? rows.slice(0, q.limit) : rows;
  }

  const last = page[page.length - 1];
  const cursor =
    hasMore && last
      ? encodeCursor({ sort: (last[sortCol] as string | null) ?? null, id: last.id })
      : null;
  const visiveis = await conversasVisiveisPeloFunil(ctx.organization_id, ctx.actor, page);

  return { conversations: visiveis, cursor, has_more: hasMore };
}

function aplicarFiltrosDaLista(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  ctx: HandlerCtx,
  q: ListConversationsQuery,
  _filtraPapel: boolean,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  // Comercial NÃO usa `neq equipe`: em SQL, NULL ≠ equipe é falso, e o
  // contato ainda sem papel sumiria da fila de venda.
  if (q.papel === "comercial") {
    // `referencedTable` é obrigatório neste PostgREST: o `.or("contacts.papel…")`
    // é parseado como coluna `contacts` e vira 500 (PGRST100) em toda a Inbox.
    query = query.or("papel.is.null,papel.eq.lead,papel.eq.cliente", {
      referencedTable: "contacts",
    });
  } else if (
    q.papel === "equipe" ||
    q.papel === "lead" ||
    q.papel === "cliente" ||
    q.papel === "ignorado"
  ) {
    query = query.eq("contacts.papel", q.papel);
  }

  // `.in` e não `.eq`: o filtro agora chega como LISTA (um valor vira lista de um,
  // e o SQL resultante é equivalente). É o que deixa a aba Fila pedir os dois
  // estados de espera numa consulta só, em vez de filtrar em memória o que a
  // página já truncou.
  if (q.status && q.status.length > 0) query = query.in("status", q.status);
  // Depois do `status` de propósito: pedir um status terminal E `exclude_finished`
  // é contradição, e a resposta certa para uma contradição é lista vazia — não
  // um dos dois lados escolhido em silêncio.
  if (q.exclude_finished) {
    query = query.not("status", "in", `(${CONVERSATION_TERMINAL_STATUSES.join(",")})`);
  }
  if (q.awaiting_reply) {
    query = query.not("last_inbound_at", "is", null);
    if (!q.status || q.status.length === 0) {
      query = query.not("status", "in", `(${CONVERSATION_TERMINAL_STATUSES.join(",")})`);
    }
  }
  if (q.ligacao_perdida) {
    query = query.not(`metadata->>${CHAVE_LIGACAO_PERDIDA}`, "is", null);
  }
  if (q.contact_id) query = query.eq("contact_id", q.contact_id);
  if (q.channel_session_id) query = query.eq("channel_session_id", q.channel_session_id);
  if (q.tag) query = query.contains("tags", [q.tag]); // tags @> array[tag] (GIN)

  if (q.assigned_to === "me") {
    if (ctx.actor.type !== "user") {
      throw new ApiError(
        400,
        "invalid_request",
        undefined,
        ctx.requestId,
        '"assigned_to=me" requer ator humano.',
      );
    }
    query = query.eq("assigned_to_user_id", ctx.actor.id);
  } else if (q.assigned_to === "unassigned") {
    query = query.is("assigned_to_user_id", null);
  } else if (q.assigned_to) {
    query = query.eq("assigned_to_user_id", q.assigned_to);
  }

  if (q.search) {
    const s = q.search.trim().replace(/[%_]/g, (m) => `\\${m}`);
    query = query.ilike("last_message_preview", `%${s}%`);
  }

  return query;
}

function aplicarCursorDaLista(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  cursorRaw: string,
  sortCol: string,
  asc: boolean,
  requestId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  const c = decodeCursor(cursorRaw);
  if (!c) {
    throw new ApiError(400, "invalid_cursor", undefined, requestId, "Cursor inválido.");
  }
  const op = asc ? "gt" : "lt";
  if (c.sort) {
    return query.or(
      `${sortCol}.${op}.${c.sort},and(${sortCol}.eq.${c.sort},id.${op}.${c.id})`,
    );
  }
  // Página já na região de sort NULL (nulls last): pagina só por id.
  query = query.is(sortCol, null);
  return asc ? query.gt("id", c.id) : query.lt("id", c.id);
}

// ---------------------------------------------------------------------------
// get
// ---------------------------------------------------------------------------

export async function getConversationHandler(
  supabase: SB,
  ctx: HandlerCtx,
  conversationId: string,
): Promise<Conversation> {
  const { data, error } = await supabase
    .from("conversations")
    .select(SELECT_COLS)
    .eq("id", conversationId)
    .eq("organization_id", ctx.organization_id)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }
  if (!data) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Conversa não encontrada.");
  }
  const conversa = data as unknown as Conversation;
  await exigeConversaNoFunil(ctx.organization_id, ctx.actor, conversa.contact_id, ctx.requestId);
  return conversa;
}

// ---------------------------------------------------------------------------
// update status (claim/close/release)
// ---------------------------------------------------------------------------

export async function patchConversationHandler(
  supabase: SB,
  ctx: HandlerCtx,
  conversationId: string,
  input: PatchConversationInput,
): Promise<Conversation> {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = {};

  /**
   * O ATALHO `status='claimed'` PASSA PELA RPC, e não escreve o dono aqui.
   *
   * Ele gravava `assigned_to_user_id` direto na tabela, e isso deixava TRÊS
   * coisas para trás em relação ao `POST /claim`: nenhum evento em
   * `conversation_assignment_events` (a auditoria de troca de dono simplesmente
   * não existia por este caminho), `assignee_kind` intocado — o que viola a
   * constraint `conversations_assignee_kind_coherence` quando a linha já tinha
   * `assignee_kind='ai'` — e, desde a 0173, o silêncio do automático não sendo
   * ligado, produzindo uma conversa com dono humano e o robô ainda respondendo.
   *
   * É a API pública versionada, alcançável por qualquer bearer agent+: dois
   * caminhos de assumir com efeitos diferentes é o defeito, não a conveniência.
   */
  await getConversationHandler(supabase, ctx, conversationId);

  const assumirPelaRpc =
    input.status === "claimed" && ctx.actor.type === "user" ? ctx.actor.id : null;

  if (assumirPelaRpc !== null) {
    const { error: erroRpc } = await supabase.rpc("fn_conversation_assign", {
      p_organization_id: ctx.organization_id,
      p_conversation_id: conversationId,
      p_to_user_id: assumirPelaRpc,
      p_reason: "claim",
      p_expected_assignee: null,
      // Sem lock otimista: este atalho nunca teve um, e passar a exigi-lo faria
      // um cliente da API que hoje funciona começar a receber 409.
      p_enforce_expected: false,
    });
    if (erroRpc) {
      throw new ApiError(500, "internal_error", undefined, ctx.requestId, erroRpc.message);
    }
  }

  if (input.status !== undefined) {
    update.status = input.status;
    update.status_changed_at = now;
  }
  if (input.tags !== undefined) {
    update.tags = input.tags;
  }

  const { data, error } = await supabase
    .from("conversations")
    .update(update)
    .eq("id", conversationId)
    .eq("organization_id", ctx.organization_id)
    .select(SELECT_COLS)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }
  if (!data) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Conversa não encontrada.");
  }

  const conv = data as unknown as Conversation;

  // MESMA REGRA DO `POST /close`, senão existem dois jeitos de fechar com efeitos
  // opostos sobre a trava do automático. Condicionado a `last_handoff_at is null`
  // pelo mesmo motivo de lá: fechar encerra o EPISÓDIO, não desfaz uma escalação.
  const virouTerminal =
    input.status !== undefined &&
    (CONVERSATION_TERMINAL_STATUSES as readonly string[]).includes(input.status);
  if (virouTerminal) {
    await supabase
      .from("conversations")
      .update({ bot_silenced_until: null })
      .eq("id", conversationId)
      .eq("organization_id", ctx.organization_id)
      .is("last_handoff_at", null);
  }
  const a = actorAuditPayload(ctx.actor);

  if (input.status !== undefined) {
    const action =
      input.status === "claimed"
        ? "conversation.claimed"
        : input.status === "closed"
          ? "conversation.closed"
          : "conversation.released";
    await audit({
      action,
      actorUserId: a.actorUserId,
      organizationId: conv.organization_id,
      resourceType: "conversation",
      resourceId: conv.id,
      requestId: ctx.requestId,
      metadata: { ...a.metadataActor, status: input.status },
    });
  }
  if (input.tags !== undefined) {
    await audit({
      action: "conversation.tags_changed",
      actorUserId: a.actorUserId,
      organizationId: conv.organization_id,
      resourceType: "conversation",
      resourceId: conv.id,
      requestId: ctx.requestId,
      metadata: { ...a.metadataActor, tags: input.tags },
    });
  }

  return conv;
}

// ---------------------------------------------------------------------------
// mark read
// ---------------------------------------------------------------------------

export async function markConversationReadHandler(
  supabase: SB,
  ctx: HandlerCtx,
  conversationId: string,
): Promise<Conversation> {
  const { data, error } = await supabase
    .from("conversations")
    .update({ unread_count_for_assignee: 0 })
    .eq("id", conversationId)
    .eq("organization_id", ctx.organization_id)
    .select(SELECT_COLS)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }
  if (!data) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Conversa não encontrada.");
  }
  return data as unknown as Conversation;
}

// ---------------------------------------------------------------------------
// mark unread — o inverso da leitura automática. 1 basta para voltar à fila.
// ---------------------------------------------------------------------------

export async function markConversationUnreadHandler(
  supabase: SB,
  ctx: HandlerCtx,
  conversationId: string,
): Promise<Conversation> {
  const { data, error } = await supabase
    .from("conversations")
    .update({ unread_count_for_assignee: 1 })
    .eq("id", conversationId)
    .eq("organization_id", ctx.organization_id)
    .select(SELECT_COLS)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }
  if (!data) {
    throw new ApiError(404, "not_found", undefined, ctx.requestId, "Conversa não encontrada.");
  }
  return data as unknown as Conversation;
}
