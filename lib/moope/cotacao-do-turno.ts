/**
 * A cotação do Frotas entra no turno já fechada. A Cloe copia.
 * Sem carro e datas, este bloco não nasce. Sem número no retorno, ninguém inventa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { consultarCotacao, type CotacaoFechada, type ResultadoCotacao } from "@/lib/moope/cliente-locadora";
import { valoresDaCotacao } from "@/lib/moope/valores-da-cotacao";
import {
  FALA_COTACAO_AUSENTE,
  textoDaCotacao,
  tipoKmDaMensagem,
} from "@/lib/moope/formato-cotacao";
import { lerPerguntaDeFrota } from "@/lib/moope/pergunta-frota";

export {
  FALA_COTACAO_AUSENTE,
  FALA_COTACAO_FECHADA,
  textoDaCotacao,
  tipoKmDaMensagem,
} from "@/lib/moope/formato-cotacao";

export function pedidoDeCotacao(texto: string, hoje: Date): {
  q: string;
  inicio: string;
  fim: string;
  tipo_km?: string;
} | null {
  const pergunta = lerPerguntaDeFrota(texto, hoje);
  if (!pergunta?.q || !pergunta.inicio || !pergunta.fim) return null;
  return {
    q: pergunta.q,
    inicio: pergunta.inicio,
    fim: pergunta.fim,
    tipo_km: tipoKmDaMensagem(texto),
  };
}

/** A data pode vir na mensagem seguinte. O carro foi dito no turno anterior. */
export function textoParaCotacao(
  mensagens: readonly { direction: string; body: string }[],
  hoje: Date,
): string {
  const entradas = mensagens
    .filter((m) => m.direction === "inbound" && m.body.trim())
    .slice(-3)
    .map((m) => m.body.trim());
  const ultima = entradas[entradas.length - 1] ?? "";
  if (!ultima) return "";
  if (pedidoDeCotacao(ultima, hoje)) return ultima;
  if (entradas.length < 2) return ultima;
  const junto = entradas.join("\n");
  return pedidoDeCotacao(junto, hoje) ? junto : ultima;
}

export async function blocoDaCotacaoDoTurno(
  admin: SupabaseClient,
  orgId: string,
  texto: string,
  hoje: Date,
  deps: { fetchFn?: typeof fetch } = {},
): Promise<{ instrucao: string; jaConsultadas: string[]; valores: number[] }> {
  const pedido = pedidoDeCotacao(texto, hoje);
  if (!pedido) return { instrucao: "", jaConsultadas: [], valores: [] };
  let resultado: ResultadoCotacao;
  try {
    resultado = await consultarCotacao(admin, orgId, pedido, deps);
  } catch {
    return { instrucao: FALA_COTACAO_AUSENTE, jaConsultadas: ["moope_consultar_cotacao"], valores: [] };
  }
  if (!resultado.ok) {
    return { instrucao: FALA_COTACAO_AUSENTE, jaConsultadas: ["moope_consultar_cotacao"], valores: [] };
  }
  const fechada = resultado as CotacaoFechada;
  return {
    instrucao: textoDaCotacao(fechada),
    jaConsultadas: ["moope_consultar_cotacao"],
    valores: valoresDaCotacao(fechada),
  };
}
