/**
 * Snapshot da fila de atendimento por org (G6-01, crm_get_queue_status).
 *
 * "Fila" canônica = conversas SEM dono e status='open' (mesma definição do badge
 * `unassigned` em /conversations/counts e da aba fila do InboxLayout — o número
 * que o manager vê é o mesmo). Read-only; org-scoping explícita em toda query.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { corteDaFila } from "@/lib/inbox/corte-da-fila";
import { CONVERSATION_QUEUE_STATUSES } from "@/lib/schemas";

import { loadEligibleAttendants } from "./eligibles";

/**
 * Payload do crm_get_queue_status:
 * - queue_size: nº de conversas na fila (unassigned ∧ status='open').
 * - avg_wait_seconds: média de (now − last_inbound_at) das conversas na fila,
 *   em segundos, arredondada. 0 quando a fila está vazia; conversa sem
 *   last_inbound_at conta como espera 0.
 * - online_eligible_count: atendentes elegíveis AGORA (disponível ∧ horário ∧
 *   com folga de capacidade) — quem pode puxar da fila neste instante.
 * - oldest_wait_seconds: espera da conversa mais antiga da fila (0 se vazia).
 */
export interface QueueStatus {
  queue_size: number;
  avg_wait_seconds: number;
  online_eligible_count: number;
  oldest_wait_seconds: number;
  /** Sem responsável e com a última mensagem do cliente há mais de 7 dias. */
  stale_count: number;
  /** Espera da mais antiga que ainda está dentro dos 7 dias. 0 se não houver. */
  active_oldest_wait_seconds: number;
}

export async function getQueueStatus(
  supabase: SupabaseClient,
  organizationId: string,
  now: Date,
): Promise<QueueStatus> {
  // O mesmo corte da aba Fila. Sem isto o painel conta gente que a caixa não mostra.
  const { desde } = await corteDaFila(supabase, organizationId);
  let filaQuery = supabase
    .from("conversations")
    .select("last_inbound_at")
    .eq("organization_id", organizationId)
    .is("assigned_to_user_id", null)
    .in("status", [...CONVERSATION_QUEUE_STATUSES]);
  if (desde) filaQuery = filaQuery.gte("created_at", desde);
  const { data: queueRows } = await filaQuery;

  const rows = (queueRows ?? []) as Array<{ last_inbound_at: string | null }>;
  const queueSize = rows.length;

  let totalWaitMs = 0;
  let oldestWaitMs = 0;
  let staleCount = 0;
  let activeOldestMs = 0;
  const seteDiasMs = 7 * 24 * 60 * 60 * 1000;
  for (const r of rows) {
    if (r.last_inbound_at) {
      const waited = now.getTime() - new Date(r.last_inbound_at).getTime();
      if (waited > 0) {
        totalWaitMs += waited;
        if (waited > oldestWaitMs) oldestWaitMs = waited;
        if (waited > seteDiasMs) staleCount += 1;
        else if (waited > activeOldestMs) activeOldestMs = waited;
      }
    }
  }
  const avgWaitSeconds = queueSize === 0 ? 0 : Math.round(totalWaitMs / queueSize / 1000);
  const oldestWaitSeconds = queueSize === 0 ? 0 : Math.round(oldestWaitMs / 1000);
  const activeOldestWaitSeconds = queueSize === 0 ? 0 : Math.round(activeOldestMs / 1000);

  const eligibles = await loadEligibleAttendants(supabase, organizationId, now);

  return {
    queue_size: queueSize,
    avg_wait_seconds: avgWaitSeconds,
    online_eligible_count: eligibles.length,
    oldest_wait_seconds: oldestWaitSeconds,
    stale_count: queueSize === 0 ? 0 : staleCount,
    active_oldest_wait_seconds: activeOldestWaitSeconds,
  };
}

/**
 * Mapa id→posição (1-based) da fila de atendimento, na MESMA fonte e ordenação
 * que o inbox vê (G5-03 / gov-5d): sem dono ∧ status='open', ordenado por
 * last_inbound_at ASC (nulls last), tiebreak id ASC. O número que a tool MCP
 * devolve é EXATAMENTE o índice desta lista — bate com a posição da fila do
 * atendente. Uma query só (a fila é limitada) — evita N+1 numa listagem.
 */
export async function getQueuePositions(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<Map<string, number>> {
  const { desde } = await corteDaFila(supabase, organizationId);
  let posicoes = supabase
    .from("conversations")
    .select("id")
    .eq("organization_id", organizationId)
    .is("assigned_to_user_id", null)
    .in("status", [...CONVERSATION_QUEUE_STATUSES])
    .order("last_inbound_at", { ascending: true, nullsFirst: false })
    .order("id", { ascending: true });
  if (desde) posicoes = posicoes.gte("created_at", desde);
  const { data } = await posicoes;

  const rows = (data ?? []) as Array<{ id: string }>;
  const map = new Map<string, number>();
  rows.forEach((r, i) => map.set(r.id, i + 1));
  return map;
}

/**
 * Posição de uma conversa na fila de espera humana (handoff v2 fallback).
 * Conta as conversas sem dono aguardando (status open|pending) cujo
 * last_inbound_at é ≤ ao da conversa alvo — 1-based, incluindo ela mesma
 * (o mais antigo aguardando = posição 1). last_inbound_at ausente ⇒ usa `now`
 * (recém-chegada, vai ao fim).
 *
 * Esta frase NÃO aplica `fila_desde`. Ela conta todo mundo ainda sem dono,
 * inclusive quem a aba Fila esconde. Quem ouve o número é o cliente; misturar
 * o corte aqui faria a frase dizer "você é o 1º" para uma conversa que a
 * equipe escolheu não atender por esta fila.
 */
export async function getQueuePosition(
  supabase: SupabaseClient,
  organizationId: string,
  lastInboundAt: string | null,
  now: Date,
): Promise<number> {
  const ref = lastInboundAt ?? now.toISOString();
  const { count } = await supabase
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .is("assigned_to_user_id", null)
    .in("status", [...CONVERSATION_QUEUE_STATUSES])
    .lte("last_inbound_at", ref);
  return count ?? 1;
}
