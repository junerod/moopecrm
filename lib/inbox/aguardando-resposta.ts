/**
 * Quem falou por último foi o cliente — a conversa espera resposta nossa.
 *
 * A regra mora aqui para a lista MCP, o retrato da operação e qualquer tela
 * futura dizerem a MESMA coisa. Sem isto, cada superfície inventava o próprio
 * recorte (não lida ≠ espera resposta) e o lead sumia no meio.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  contatoDoEmbed,
  rotuloDoContato,
  SEM_NOME,
  temNomeApresentavel,
  type ContatoNomeavel,
} from "@/lib/contacts/rotulo-do-contato";
import { CONVERSATION_TERMINAL_STATUSES } from "@/lib/schemas";

export function conversaAguardaResposta(c: {
  last_inbound_at: string | null;
  last_outbound_at: string | null;
  status: string;
}): boolean {
  if ((CONVERSATION_TERMINAL_STATUSES as readonly string[]).includes(c.status)) {
    return false;
  }
  if (!c.last_inbound_at) return false;
  if (!c.last_outbound_at) return true;
  return c.last_outbound_at < c.last_inbound_at;
}

/**
 * Nome de gente para o modelo. Telefone fica de fora: a lista MCP não é ficha
 * de cadastro, e o número no payload de análise vaza PII sem ajudar a decidir
 * quem espera.
 */
export function nomeDoContatoSemTelefone(
  bruto: ContatoNomeavel | ContatoNomeavel[] | null | undefined,
): string | null {
  const contato = contatoDoEmbed(bruto);
  if (!temNomeApresentavel(contato)) return null;
  const rotulo = rotuloDoContato(contato);
  return rotulo === SEM_NOME ? null : rotulo;
}

const TETO_DA_VARREDURA = 2_000;
const LOTE = 500;

/**
 * Conta conversas vivas em que o cliente falou por último.
 *
 * PostgREST não compara duas colunas no filtro, então a conta varre o recorte
 * (inbound presente, status não terminal) e aplica a regra em memória. O teto
 * cobre o tenant-alvo; acima disso o número vira piso (`atingiu_teto`).
 */
export async function contarConversasAguardandoResposta(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<{ total: number; atingiu_teto: boolean }> {
  let total = 0;
  let lidas = 0;
  let offset = 0;

  while (lidas < TETO_DA_VARREDURA) {
    const { data, error } = await supabase
      .from("conversations")
      .select("id, last_inbound_at, last_outbound_at, status")
      .eq("organization_id", organizationId)
      .not("last_inbound_at", "is", null)
      .not("status", "in", `(${CONVERSATION_TERMINAL_STATUSES.join(",")})`)
      .order("id", { ascending: true })
      .range(offset, offset + LOTE - 1);
    if (error) throw new Error(`aguardando_resposta_count_failed: ${error.message}`);

    const rows = (data ?? []) as Array<{
      last_inbound_at: string | null;
      last_outbound_at: string | null;
      status: string;
    }>;
    for (const row of rows) {
      if (conversaAguardaResposta(row)) total += 1;
    }
    lidas += rows.length;
    if (rows.length < LOTE) return { total, atingiu_teto: false };
    offset += LOTE;
  }

  return { total, atingiu_teto: true };
}
