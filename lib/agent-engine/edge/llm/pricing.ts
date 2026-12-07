/**
 * Tabela que o motor grava em `llm_calls.cost_cents` (e que a tela de Uso lê).
 *
 * Entrada e saída do Sonnet 4, do Haiku 4 e do Opus 4: docs da Anthropic
 * conferidas em 2026-07. Sonnet 5, Opus 5 e Opus 4.8 seguem o catálogo 0104
 * (`ai_models` / `ai_pricing`): o Sonnet 5 teve introdução a US$ 2/US$ 10 por
 * milhão até 31/08/2026 e, a partir de 01/09/2026, volta a US$ 3/US$ 15.
 * Cache: leitura = 0,1× a entrada; gravação no TTL de 1h = 2× a entrada
 * (a doutrina de cache; CLAUDE.md regra 15).
 *
 * Modelo fora da tabela → custo NULL. O teto soma coalesce(cost_cents, 0),
 * então um modelo sem preço não consome o teto. Inventar 0 faria a tela
 * dizer que a chamada foi de graça.
 */

interface Tarifa {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite1h: number;
}

/** USD por MILHÃO de tokens. A chave mais longa ganha (`opus-4-8` antes de `opus-4`). */
const USD_PER_MTOK: Record<string, Tarifa> = {
  'claude-opus-4-8': { input: 5, output: 25, cacheRead: 0.5, cacheWrite1h: 10 },
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5, cacheWrite1h: 10 },
  'claude-opus-4': { input: 15, output: 75, cacheRead: 1.5, cacheWrite1h: 30 },
  'claude-sonnet-5': { input: 3, output: 15, cacheRead: 0.3, cacheWrite1h: 6 },
  'claude-sonnet-4': { input: 3, output: 15, cacheRead: 0.3, cacheWrite1h: 6 },
  'claude-haiku-4': { input: 1, output: 5, cacheRead: 0.1, cacheWrite1h: 2 },
};

/** Introdução do catálogo 0104: até o fim de 31/08/2026 UTC. */
const SONNET_5_INTRO: Tarifa = { input: 2, output: 10, cacheRead: 0.2, cacheWrite1h: 4 };
const FIM_DA_INTRODUCAO_SONNET_5 = Date.parse('2026-09-01T00:00:00.000Z');

const CHAVES = Object.keys(USD_PER_MTOK).sort((a, b) => b.length - a.length);

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

/** `anthropic/claude-sonnet-5` e `claude-sonnet-5` são o mesmo modelo. */
function idDoModelo(model: string): string {
  const barra = model.lastIndexOf('/');
  return barra === -1 ? model : model.slice(barra + 1);
}

function tarifaDe(model: string, quando?: Date): Tarifa | null {
  const id = idDoModelo(model);
  if (
    id.startsWith('claude-sonnet-5') &&
    quando !== undefined &&
    !Number.isNaN(quando.getTime()) &&
    quando.getTime() < FIM_DA_INTRODUCAO_SONNET_5
  ) {
    return SONNET_5_INTRO;
  }
  const chave = CHAVES.find((prefixo) => id.startsWith(prefixo));
  if (chave === undefined) return null;
  return USD_PER_MTOK[chave] ?? null;
}

/**
 * Custo em CENTS (fracionário; coluna numeric) ou null se o modelo não tem preço
 * conhecido. `inputTokens` é o TOTAL do usage do SDK — a parcela cacheada é
 * descontada e cobrada pela tarifa de cache.
 *
 * `quando` só muda o Sonnet 5: chamada anterior a 01/09/2026 UTC usa o preço
 * de introdução. Sem data, vale a tarifa de hoje.
 */
export function costCents(model: string, usage: TokenUsage, quando?: Date): number | null {
  const p = tarifaDe(model, quando);
  if (p === null) return null;
  const noCacheInput = Math.max(0, usage.inputTokens - usage.cacheReadTokens - usage.cacheWriteTokens);
  const usd =
    (noCacheInput * p.input +
      usage.cacheReadTokens * p.cacheRead +
      usage.cacheWriteTokens * p.cacheWrite1h +
      usage.outputTokens * p.output) /
    1_000_000;
  return usd * 100;
}

function numero(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * O que a tela de Uso mostra. Linha que já tem `cost_cents` fica como foi
 * gravada — reescrever o passado faria o teto de gasto pular de uma vez.
 * Linha sem preço (Sonnet 5 antes desta tabela) é calculada na leitura.
 */
export function custoDaLinha(linha: {
  model: string | null | undefined;
  cost_cents: number | string | null | undefined;
  input_tokens: number | string | null | undefined;
  output_tokens: number | string | null | undefined;
  cache_read_tokens: number | string | null | undefined;
  cache_write_tokens: number | string | null | undefined;
  created_at?: string | null;
}): number | null {
  const gravado = numero(linha.cost_cents);
  if (gravado !== null) return gravado;
  if (!linha.model) return null;
  const quando = linha.created_at ? new Date(linha.created_at) : undefined;
  return costCents(
    linha.model,
    {
      inputTokens: numero(linha.input_tokens) ?? 0,
      outputTokens: numero(linha.output_tokens) ?? 0,
      cacheReadTokens: numero(linha.cache_read_tokens) ?? 0,
      cacheWriteTokens: numero(linha.cache_write_tokens) ?? 0,
    },
    quando !== undefined && !Number.isNaN(quando.getTime()) ? quando : undefined,
  );
}
