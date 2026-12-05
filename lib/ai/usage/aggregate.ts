import { PONTO_POR_ID } from "@/lib/ai/pontos/registro";

/**
 * Pure aggregator for the AI usage observability dashboard.
 *
 * Receives raw `ai_invocations` rows + per-day inbound/handoff counts and
 * returns the payload consumed by `/api/v1/ai/usage`. Kept side-effect free
 * to make it easy to unit test.
 */

export interface InvocationRow {
  created_at: string;
  invocation_kind: string;
  cost_cents: number | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_tokens: number | null;
  latency_ms: number | null;
  /** Ausente nas linhas antigas do teste: a tela agrupa como "não informado". */
  model?: string | null;
  provider?: string | null;
  cache_read_tokens?: number | null;
  cache_write_tokens?: number | null;
}

export interface GastoPorChamada {
  purpose: string;
  rotulo: string;
  chamadas: number;
  /** Centavos de dólar. Chamada sem preço conhecido não entra aqui. */
  cost_cents: number;
  /** Chamadas cujo modelo não tem preço na tabela — o total da tela é menor que a fatura. */
  sem_preco: number;
  input_tokens: number;
  output_tokens: number;
}

export interface GastoPorModelo {
  provider: string;
  model: string;
  chamadas: number;
  cost_cents: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  sem_preco: number;
}

export interface UsagePayload {
  range: { from: string; to: string };
  /** Avisos do período: recorte, data futura, amostra cortada. */
  avisos: string[];
  totals: {
    cost_cents: number;
    total_tokens: number;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    invocations: number;
    p50_latency_ms: number;
    p95_latency_ms: number;
    handoff_rate: number;
    sem_preco: number;
  };
  series: {
    cost_cents: Array<{ day: string; value: number }>;
    total_tokens: Array<{ day: string; value: number }>;
    p50_latency_ms: Array<{ day: string; value: number }>;
    p95_latency_ms: Array<{ day: string; value: number }>;
    handoff_rate: Array<{ day: string; value: number }>;
  };
  by_kind: Record<string, number>;
  /** Onde o dinheiro foi, uma linha por tipo de chamada. Maior custo primeiro. */
  por_chamada: GastoPorChamada[];
  /** O mesmo gasto, agora por provedor e modelo. Vale para qualquer um conectado. */
  por_modelo: GastoPorModelo[];
}

/** Format a Date as YYYY-MM-DD in UTC. */
export function toUtcDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Build a contiguous list of UTC day strings from `from` to `to` inclusive. */
export function daysBetween(from: Date, to: Date): string[] {
  const out: string[] = [];
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const end = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
  while (cursor.getTime() <= end.getTime()) {
    out.push(toUtcDay(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0]!;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx]!;
}

function tokensOf(row: InvocationRow): number {
  if (row.total_tokens != null) return row.total_tokens;
  return (row.prompt_tokens ?? 0) + (row.completion_tokens ?? 0);
}

export function aggregateUsage(
  rows: InvocationRow[],
  dailyInbounds: Map<string, number>,
  dailyHandoffs: Map<string, number>,
  range: { from: Date; to: Date },
  avisos: string[] = [],
): UsagePayload {
  const days = daysBetween(range.from, range.to);

  // Per-day buckets.
  const buckets = new Map<
    string,
    { cost: number; tokens: number; latencies: number[]; count: number }
  >();
  for (const day of days) {
    buckets.set(day, { cost: 0, tokens: 0, latencies: [], count: 0 });
  }

  const byKind: Record<string, number> = {};
  const porChamada = new Map<
    string,
    { chamadas: number; cost: number; sem: number; input: number; output: number }
  >();
  const porModelo = new Map<
    string,
    GastoPorModelo
  >();
  let totalCost = 0;
  let totalTokens = 0;
  let totalInput = 0;
  let totalOutput = 0;
  let totalCache = 0;
  let semPreco = 0;
  const allLatencies: number[] = [];

  for (const row of rows) {
    const day = row.created_at.slice(0, 10);
    const bucket = buckets.get(day);
    if (!bucket) continue; // outside range — skip defensively
    const cost = row.cost_cents ?? 0;
    const tokens = tokensOf(row);
    const latency = row.latency_ms ?? 0;

    bucket.cost += cost;
    bucket.tokens += tokens;
    bucket.count += 1;
    if (latency > 0) {
      bucket.latencies.push(latency);
      allLatencies.push(latency);
    }

    totalCost += cost;
    totalTokens += tokens;
    totalInput += row.prompt_tokens ?? 0;
    totalOutput += row.completion_tokens ?? 0;
    totalCache += row.cache_read_tokens ?? 0;

    const kind = row.invocation_kind;
    byKind[kind] = (byKind[kind] ?? 0) + 1;
    const linha = porChamada.get(kind) ?? { chamadas: 0, cost: 0, sem: 0, input: 0, output: 0 };
    linha.chamadas += 1;
    linha.input += row.prompt_tokens ?? 0;
    linha.output += row.completion_tokens ?? 0;
    if (row.cost_cents == null) {
      linha.sem += 1;
      semPreco += 1;
    } else {
      linha.cost += row.cost_cents;
    }
    porChamada.set(kind, linha);

    const provider = row.provider?.trim() || "não informado";
    const model = row.model?.trim() || "não informado";
    const chave = `${provider}\u0000${model}`;
    const modelo = porModelo.get(chave) ?? {
      provider,
      model,
      chamadas: 0,
      cost_cents: 0,
      input_tokens: 0,
      output_tokens: 0,
      cache_read_tokens: 0,
      sem_preco: 0,
    };
    modelo.chamadas += 1;
    modelo.input_tokens += row.prompt_tokens ?? 0;
    modelo.output_tokens += row.completion_tokens ?? 0;
    modelo.cache_read_tokens += row.cache_read_tokens ?? 0;
    if (row.cost_cents == null) modelo.sem_preco += 1;
    else modelo.cost_cents += row.cost_cents;
    porModelo.set(chave, modelo);
  }

  const costSeries: Array<{ day: string; value: number }> = [];
  const tokensSeries: Array<{ day: string; value: number }> = [];
  const p50Series: Array<{ day: string; value: number }> = [];
  const p95Series: Array<{ day: string; value: number }> = [];
  const handoffSeries: Array<{ day: string; value: number }> = [];

  let totalInvocations = 0;
  for (const day of days) {
    const bucket = buckets.get(day)!;
    const sortedLat = [...bucket.latencies].sort((a, b) => a - b);
    const p50 = percentile(sortedLat, 50);
    const p95 = percentile(sortedLat, 95);
    const inb = dailyInbounds.get(day) ?? 0;
    const hand = dailyHandoffs.get(day) ?? 0;
    const rate = inb > 0 ? hand / inb : 0;

    costSeries.push({ day, value: bucket.cost });
    tokensSeries.push({ day, value: bucket.tokens });
    p50Series.push({ day, value: p50 });
    p95Series.push({ day, value: p95 });
    handoffSeries.push({ day, value: Number(rate.toFixed(4)) });

    totalInvocations += bucket.count;
  }

  const sortedAll = [...allLatencies].sort((a, b) => a - b);
  const p50All = percentile(sortedAll, 50);
  const p95All = percentile(sortedAll, 95);

  let totalInbounds = 0;
  let totalHandoffs = 0;
  for (const day of days) {
    totalInbounds += dailyInbounds.get(day) ?? 0;
    totalHandoffs += dailyHandoffs.get(day) ?? 0;
  }
  const overallRate = totalInbounds > 0 ? totalHandoffs / totalInbounds : 0;

  return {
    range: {
      from: toUtcDay(range.from),
      to: toUtcDay(range.to),
    },
    avisos,
    totals: {
      cost_cents: totalCost,
      total_tokens: totalTokens,
      input_tokens: totalInput,
      output_tokens: totalOutput,
      cache_read_tokens: totalCache,
      invocations: totalInvocations,
      p50_latency_ms: p50All,
      p95_latency_ms: p95All,
      handoff_rate: Number(overallRate.toFixed(4)),
      sem_preco: semPreco,
    },
    series: {
      cost_cents: costSeries,
      total_tokens: tokensSeries,
      p50_latency_ms: p50Series,
      p95_latency_ms: p95Series,
      handoff_rate: handoffSeries,
    },
    by_kind: byKind,
    por_chamada: [...porChamada.entries()]
      .map(([purpose, linha]) => ({
        purpose,
        rotulo: PONTO_POR_ID.get(purpose)?.rotulo ?? purpose,
        chamadas: linha.chamadas,
        cost_cents: linha.cost,
        sem_preco: linha.sem,
        input_tokens: linha.input,
        output_tokens: linha.output,
      }))
      .sort((a, b) => b.cost_cents - a.cost_cents || b.chamadas - a.chamadas),
    por_modelo: [...porModelo.values()].sort(
      (a, b) => b.cost_cents - a.cost_cents || b.chamadas - a.chamadas,
    ),
  };
}
