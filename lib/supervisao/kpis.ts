/**
 * Supervisão operacional — agrega fontes JÁ existentes.
 * Sem warehouse, sem métrica que o backend não mede.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { agregarMetricas, aplicarDesfecho, desfechoDosLeads } from "@/lib/campanhas/metricas";
import { rotuloDaOrigem, tituloDoConteudo } from "@/lib/crm/origem-comercial";
import { MOOPE_OUTBOUND_TYPES } from "@/lib/moope/tipos";
import { getQueueStatus } from "@/lib/routing/queue";
import { CONVERSATION_TERMINAL_STATUSES } from "@/lib/schemas";
import { diasEntre, eixosDeSaude, mediana, type EixoDeSaude } from "@/lib/supervisao/saude-do-funil";

export interface KpisDeSupervisao {
  atendimento: {
    fila: number;
    espera_mais_antiga_s: number;
    primeira_resposta_media_s: number | null;
    conversas_abertas: number;
    conversas_por_atendente: Array<{ user_id: string; abertas: number }>;
    fila_parada: number;
    espera_da_fila_ativa_s: number;
  };
  inteligencia: {
    chamadas: number;
    custo_cents: number;
    acoes_facejus: number;
  };
  comercial: {
    leads_novos: number;
    oportunidades_abertas: number;
    sem_proxima_acao: number;
    atrasadas: number;
    ganhos: number;
    perdidos: number;
    conversao: number | null;
    demandas_abertas: number;
  };
  funil: Array<{
    stage_id: string;
    stage_name: string;
    pipeline_id: string;
    pipeline_name: string;
    count: number;
    value_cents: number;
    /** Mediana de dias na etapa atual, entre os abertos. Null = ninguém parado ali. */
    mediana_dias: number | null;
  }>;
  ritmo: {
    mediana_dias_ate_ganho: number | null;
    mediana_dias_ate_perda: number | null;
    ganhos_com_data: number;
    perdas_com_data: number;
  };
  saude: EixoDeSaude[];
  campanhas: {
    executadas: number;
    enviados: number;
    respostas: number;
    leads_associados: number;
    opt_outs: number;
    ganhos: number;
    perdidos: number;
    valor_ganho_cents: number;
  };
  origem: Array<{
    chave: string;
    rotulo: string;
    novos: number;
    ganhos: number;
    perdidos: number;
    valor_ganho_cents: number;
  }>;
  conteudos: Array<{
    titulo: string;
    novos: number;
    ganhos: number;
    perdidos: number;
    valor_ganho_cents: number;
  }>;
  perdas: Array<{
    motivo: string;
    quantidade: number;
    valor_cents: number;
  }>;
  atendentes: Array<{
    user_id: string;
    conversas: number;
    primeira_resposta_s: number | null;
    resolvidas: number;
    leads: number;
    ganhos: number;
    atrasadas: number;
  }>;
}

export async function carregarKpisDeSupervisao(
  db: SupabaseClient,
  entrada: { organizationId: string; from: Date; to: Date },
): Promise<KpisDeSupervisao> {
  const { organizationId: org, from, to } = entrada;
  const fromIso = from.toISOString();
  const toIso = to.toISOString();

  const fila = await getQueueStatus(db, org, to);

  const { data: rpc } = await db.rpc("fn_attendant_metrics", {
    p_org: org,
    p_from: fromIso,
    p_to: toIso,
    p_owner: null,
  });
  const attendants = ((rpc as { attendants?: Array<{
    user_id: string;
    won: number;
    lost: number;
    conversations_handled: number;
    avg_first_response_seconds: number | null;
  }> } | null)?.attendants ?? []);

  const comResposta = attendants.filter((a) => a.avg_first_response_seconds != null);
  const primeira =
    comResposta.length === 0
      ? null
      : comResposta.reduce((acc, a) => acc + (a.avg_first_response_seconds ?? 0), 0)
        / comResposta.length;

  const { count: abertas } = await db
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("status", "open");

  const { data: porDono } = await db
    .from("conversations")
    .select("assigned_to_user_id")
    .eq("organization_id", org)
    .eq("status", "open")
    .not("assigned_to_user_id", "is", null);

  const convPor: Record<string, number> = {};
  for (const r of (porDono ?? []) as Array<{ assigned_to_user_id: string | null }>) {
    if (!r.assigned_to_user_id) continue;
    convPor[r.assigned_to_user_id] = (convPor[r.assigned_to_user_id] ?? 0) + 1;
  }

  const { count: leadsNovos } = await db
    .from("crm_leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .gte("created_at", fromIso)
    .lte("created_at", toIso);

  const { count: abertos } = await db
    .from("crm_leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("status", "open");

  const { data: demandas } = await db
    .from("demandas")
    .select("id, proximo_passo, proximo_passo_em, dono_user_id, fechada_em")
    .eq("organization_id", org)
    .is("fechada_em", null);

  let semPasso = 0;
  let atrasadas = 0;
  const atrasadasPor: Record<string, number> = {};
  for (const d of (demandas ?? []) as Array<{
    proximo_passo: string | null;
    proximo_passo_em: string | null;
    dono_user_id: string | null;
  }>) {
    if (!d.proximo_passo) semPasso += 1;
    if (d.proximo_passo_em && new Date(d.proximo_passo_em).getTime() < to.getTime()) {
      atrasadas += 1;
      if (d.dono_user_id) {
        atrasadasPor[d.dono_user_id] = (atrasadasPor[d.dono_user_id] ?? 0) + 1;
      }
    }
  }

  const { count: ganhos } = await db
    .from("crm_leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("status", "won")
    .gte("closed_at", fromIso)
    .lte("closed_at", toIso);

  const { count: perdidos } = await db
    .from("crm_leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("status", "lost")
    .gte("closed_at", fromIso)
    .lte("closed_at", toIso);

  const g = ganhos ?? 0;
  const p = perdidos ?? 0;
  const conversao = g + p === 0 ? null : g / (g + p);

  const { data: stages } = await db
    .from("crm_stages")
    .select("id, name, position, pipeline_id, is_won, is_lost, is_archived")
    .eq("organization_id", org)
    .eq("is_archived", false)
    .order("position", { ascending: true });

  const { data: leadsAbertos } = await db
    .from("crm_leads")
    .select("stage_id, value_cents, created_at, stage_changed_at")
    .eq("organization_id", org)
    .eq("status", "open");

  const { data: pipelines } = await db
    .from("crm_pipelines")
    .select("id, name")
    .eq("organization_id", org);

  const nomeDoFunil = new Map(
    ((pipelines ?? []) as Array<{ id: string; name: string | null }>).map((p) => [
      p.id,
      p.name?.trim() || "Funil",
    ]),
  );

  const valorPor: Record<string, { count: number; value_cents: number; idades: number[] }> = {};
  for (const l of (leadsAbertos ?? []) as Array<{
    stage_id: string;
    value_cents: number | null;
    created_at: string;
    stage_changed_at: string | null;
  }>) {
    const cur = valorPor[l.stage_id] ?? { count: 0, value_cents: 0, idades: [] };
    cur.count += 1;
    cur.value_cents += l.value_cents ?? 0;
    const dias = diasEntre(l.stage_changed_at ?? l.created_at, to);
    if (dias != null) cur.idades.push(dias);
    valorPor[l.stage_id] = cur;
  }

  const funil = ((stages ?? []) as Array<{
    id: string;
    name: string;
    pipeline_id: string;
    is_won: boolean;
    is_lost: boolean;
  }>)
    .filter((s) => !s.is_won && !s.is_lost)
    .map((s) => ({
      stage_id: s.id,
      stage_name: s.name,
      pipeline_id: s.pipeline_id,
      pipeline_name: nomeDoFunil.get(s.pipeline_id) ?? "Funil",
      count: valorPor[s.id]?.count ?? 0,
      value_cents: valorPor[s.id]?.value_cents ?? 0,
      mediana_dias: mediana(valorPor[s.id]?.idades ?? []),
    }));

  const { data: fechadosNoPeriodo } = await db
    .from("crm_leads")
    .select("status, created_at, closed_at")
    .eq("organization_id", org)
    .in("status", ["won", "lost"])
    .gte("closed_at", fromIso)
    .lte("closed_at", toIso)
    .limit(5000);

  const diasAteGanho: number[] = [];
  const diasAtePerda: number[] = [];
  for (const l of (fechadosNoPeriodo ?? []) as Array<{
    status: string;
    created_at: string;
    closed_at: string | null;
  }>) {
    if (!l.closed_at) continue;
    const dias = diasEntre(l.created_at, new Date(l.closed_at));
    if (dias == null) continue;
    if (l.status === "won") diasAteGanho.push(dias);
    else if (l.status === "lost") diasAtePerda.push(dias);
  }
  const ritmo: KpisDeSupervisao["ritmo"] = {
    mediana_dias_ate_ganho: mediana(diasAteGanho),
    mediana_dias_ate_perda: mediana(diasAtePerda),
    ganhos_com_data: diasAteGanho.length,
    perdas_com_data: diasAtePerda.length,
  };

  const { data: camps } = await db
    .from("campaigns")
    .select("id, status, started_at")
    .eq("organization_id", org)
    .in("status", ["running", "completed", "cancelled", "failed"]);

  const campanhasPeriodo = ((camps ?? []) as Array<{ id: string; started_at: string | null }>).filter(
    (c) => !c.started_at || (c.started_at >= fromIso && c.started_at <= toIso),
  );
  const campIds = campanhasPeriodo.map((c) => c.id);
  let campAgg = agregarMetricas([]);
  if (campIds.length > 0) {
    const { data: recs } = await db
      .from("campaign_recipients")
      .select("status, lead_id")
      .eq("organization_id", org)
      .in("campaign_id", campIds);
    campAgg = agregarMetricas((recs ?? []) as Array<{ status: string; lead_id: string | null }>);
    const leadIds = [
      ...new Set(
        ((recs ?? []) as Array<{ lead_id: string | null }>)
          .map((r) => r.lead_id)
          .filter((x): x is string => Boolean(x)),
      ),
    ];
    if (leadIds.length > 0) {
      const { data: leadsCamp } = await db
        .from("crm_leads")
        .select("status, value_cents")
        .eq("organization_id", org)
        .in("id", leadIds);
      campAgg = aplicarDesfecho(
        campAgg,
        desfechoDosLeads(
          (leadsCamp ?? []) as Array<{ status: string | null; value_cents: number | null }>,
        ),
      );
    }
  }

  const { data: resolvidas } = await db
    .from("conversations")
    .select("assigned_to_user_id")
    .eq("organization_id", org)
    .in("status", [...CONVERSATION_TERMINAL_STATUSES])
    .gte("status_changed_at", fromIso)
    .lte("status_changed_at", toIso);

  const resPor: Record<string, number> = {};
  for (const r of (resolvidas ?? []) as Array<{ assigned_to_user_id: string | null }>) {
    if (!r.assigned_to_user_id) continue;
    resPor[r.assigned_to_user_id] = (resPor[r.assigned_to_user_id] ?? 0) + 1;
  }

  const { data: leadsPorDono } = await db
    .from("crm_leads")
    .select("owner_user_id")
    .eq("organization_id", org)
    .gte("created_at", fromIso)
    .lte("created_at", toIso);

  const leadsPor: Record<string, number> = {};
  for (const l of (leadsPorDono ?? []) as Array<{ owner_user_id: string | null }>) {
    if (!l.owner_user_id) continue;
    leadsPor[l.owner_user_id] = (leadsPor[l.owner_user_id] ?? 0) + 1;
  }

  const atendentes = attendants.map((a) => ({
    user_id: a.user_id,
    conversas: a.conversations_handled,
    primeira_resposta_s: a.avg_first_response_seconds,
    resolvidas: resPor[a.user_id] ?? 0,
    leads: leadsPor[a.user_id] ?? 0,
    ganhos: a.won,
    atrasadas: atrasadasPor[a.user_id] ?? 0,
  }));

  return {
    atendimento: {
      fila: fila.queue_size,
      espera_mais_antiga_s: fila.oldest_wait_seconds,
      primeira_resposta_media_s: Number.isFinite(primeira) ? Math.round(primeira!) : null,
      conversas_abertas: abertas ?? 0,
      conversas_por_atendente: Object.entries(convPor).map(([user_id, n]) => ({
        user_id,
        abertas: n,
      })),
      fila_parada: fila.stale_count,
      espera_da_fila_ativa_s: fila.active_oldest_wait_seconds,
    },
    inteligencia: await inteligenciaDoPeriodo(db, org, fromIso, toIso),
    comercial: {
      leads_novos: leadsNovos ?? 0,
      oportunidades_abertas: abertos ?? 0,
      sem_proxima_acao: semPasso,
      atrasadas,
      ganhos: g,
      perdidos: p,
      conversao,
      demandas_abertas: (demandas ?? []).length,
    },
    funil,
    ritmo,
    saude: eixosDeSaude({
      primeira_resposta_media_s: Number.isFinite(primeira) ? Math.round(primeira!) : null,
      fila: fila.queue_size,
      fila_parada: fila.stale_count,
      demandas_abertas: (demandas ?? []).length,
      sem_proxima_acao: semPasso,
      ganhos: g,
      perdidos: p,
      conversao,
      enviados: campAgg.enviadas,
      opt_outs: campAgg.opt_outs,
      respostas: campAgg.respondidas,
      atrasadas,
    }),
    campanhas: {
      executadas: campanhasPeriodo.length,
      enviados: campAgg.enviadas,
      respostas: campAgg.respondidas,
      leads_associados: campAgg.leads_associados,
      opt_outs: campAgg.opt_outs,
      ganhos: campAgg.ganhos,
      perdidos: campAgg.perdidos,
      valor_ganho_cents: campAgg.valor_ganho_cents,
    },
    origem: await agregarOrigemDoPeriodo(db, org, fromIso, toIso),
    conteudos: await agregarConteudosDoPeriodo(db, org, fromIso, toIso),
    perdas: await agregarMotivosDePerdaDoPeriodo(db, org, fromIso, toIso),
    atendentes,
  };
}

async function inteligenciaDoPeriodo(
  db: SupabaseClient,
  org: string,
  fromIso: string,
  toIso: string,
): Promise<KpisDeSupervisao["inteligencia"]> {
  const { data, count } = await db
    .from("ai_invocations")
    .select("cost_cents", { count: "exact" })
    .eq("organization_id", org)
    .gte("created_at", fromIso)
    .lte("created_at", toIso)
    .limit(5000);
  const { count: acoes } = await db
    .from("event_log")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .in("event_type", [...MOOPE_OUTBOUND_TYPES])
    .gte("created_at", fromIso)
    .lte("created_at", toIso);
  const custo = ((data ?? []) as Array<{ cost_cents: number | null }>).reduce(
    (acc, row) => acc + (row.cost_cents ?? 0),
    0,
  );
  return { chamadas: count ?? 0, custo_cents: custo, acoes_facejus: acoes ?? 0 };
}

async function agregarOrigemDoPeriodo(
  db: SupabaseClient,
  org: string,
  fromIso: string,
  toIso: string,
): Promise<KpisDeSupervisao["origem"]> {
  const por = new Map<
    string,
    { chave: string; rotulo: string; novos: number; ganhos: number; perdidos: number; valor_ganho_cents: number }
  >();
  function linha(source: string | null) {
    const chave = source && source.trim() ? source : "sem_origem";
    const atual = por.get(chave);
    if (atual) return atual;
    const nova = {
      chave,
      rotulo: chave === "sem_origem" ? "Sem origem" : rotuloDaOrigem(chave),
      novos: 0,
      ganhos: 0,
      perdidos: 0,
      valor_ganho_cents: 0,
    };
    por.set(chave, nova);
    return nova;
  }

  const { data: nascidos } = await db
    .from("crm_leads")
    .select("source")
    .eq("organization_id", org)
    .gte("created_at", fromIso)
    .lte("created_at", toIso);
  for (const l of (nascidos ?? []) as Array<{ source: string | null }>) {
    linha(l.source).novos += 1;
  }

  const { data: fechados } = await db
    .from("crm_leads")
    .select("source, status, value_cents")
    .eq("organization_id", org)
    .in("status", ["won", "lost"])
    .gte("closed_at", fromIso)
    .lte("closed_at", toIso);
  for (const l of (fechados ?? []) as Array<{
    source: string | null;
    status: string;
    value_cents: number | null;
  }>) {
    const row = linha(l.source);
    if (l.status === "won") {
      row.ganhos += 1;
      row.valor_ganho_cents += Math.max(0, l.value_cents ?? 0);
    } else if (l.status === "lost") {
      row.perdidos += 1;
    }
  }

  return [...por.values()].sort((a, b) => b.ganhos + b.novos - (a.ganhos + a.novos));
}

async function agregarConteudosDoPeriodo(
  db: SupabaseClient,
  org: string,
  fromIso: string,
  toIso: string,
): Promise<KpisDeSupervisao["conteudos"]> {
  const por = new Map<
    string,
    { titulo: string; novos: number; ganhos: number; perdidos: number; valor_ganho_cents: number }
  >();
  function linha(titulo: string) {
    const atual = por.get(titulo);
    if (atual) return atual;
    const nova = { titulo, novos: 0, ganhos: 0, perdidos: 0, valor_ganho_cents: 0 };
    por.set(titulo, nova);
    return nova;
  }

  const { data: nascidos } = await db
    .from("crm_leads")
    .select("source_metadata")
    .eq("organization_id", org)
    .gte("created_at", fromIso)
    .lte("created_at", toIso);
  for (const l of (nascidos ?? []) as Array<{ source_metadata: unknown }>) {
    const titulo = tituloDoConteudo(l.source_metadata);
    if (titulo) linha(titulo).novos += 1;
  }

  const { data: fechados } = await db
    .from("crm_leads")
    .select("source_metadata, status, value_cents")
    .eq("organization_id", org)
    .in("status", ["won", "lost"])
    .gte("closed_at", fromIso)
    .lte("closed_at", toIso);
  for (const l of (fechados ?? []) as Array<{
    source_metadata: unknown;
    status: string;
    value_cents: number | null;
  }>) {
    const titulo = tituloDoConteudo(l.source_metadata);
    if (!titulo) continue;
    const row = linha(titulo);
    if (l.status === "won") {
      row.ganhos += 1;
      row.valor_ganho_cents += Math.max(0, l.value_cents ?? 0);
    } else if (l.status === "lost") {
      row.perdidos += 1;
    }
  }

  return [...por.values()].sort((a, b) => b.ganhos + b.novos - (a.ganhos + a.novos));
}

/** Motivo que o humano digitou ao perder — sem inventar taxonomia. */
export function agregarMotivosDePerda(
  perdas: Array<{ lost_reason: string | null; value_cents?: number | null }>,
): KpisDeSupervisao["perdas"] {
  const por = new Map<string, { motivo: string; quantidade: number; valor_cents: number }>();
  for (const l of perdas) {
    const motivo = (l.lost_reason ?? "").trim() || "Sem motivo";
    const atual = por.get(motivo) ?? { motivo, quantidade: 0, valor_cents: 0 };
    atual.quantidade += 1;
    atual.valor_cents += Math.max(0, l.value_cents ?? 0);
    por.set(motivo, atual);
  }
  return [...por.values()].sort((a, b) => b.quantidade - a.quantidade);
}

async function agregarMotivosDePerdaDoPeriodo(
  db: SupabaseClient,
  org: string,
  fromIso: string,
  toIso: string,
): Promise<KpisDeSupervisao["perdas"]> {
  const { data } = await db
    .from("crm_leads")
    .select("lost_reason, value_cents")
    .eq("organization_id", org)
    .eq("status", "lost")
    .gte("closed_at", fromIso)
    .lte("closed_at", toIso);
  return agregarMotivosDePerda(
    (data ?? []) as Array<{ lost_reason: string | null; value_cents: number | null }>,
  );
}
