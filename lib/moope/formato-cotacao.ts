/**
 * Texto da cotação fechada. Só formata o que o Frotas devolveu.
 * Não multiplica diária, não calcula Pix e não calcula desconto.
 */
import type { CotacaoFechada, PlanoDaCotacao } from "@/lib/moope/cliente-locadora";

export const FALA_COTACAO_FECHADA =
  "Cotação fechada pelo Frotas. Copie estes números. Não multiplique diária por dias. Não calcule Pix nem desconto.";

export const FALA_COTACAO_AUSENTE =
  "A cotação do Frotas não voltou. Não invente valor, diárias, Pix nem desconto. Diga que não conseguiu consultar agora.";

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function tipoKmDaMensagem(texto: string): string | undefined {
  const n = semAcento(texto);
  if (/\bkm\s*limitad|\blimitado\b/.test(n) && /\bkm\b/.test(n)) return "km_limitado";
  if (/\bpacote\s*(de\s*)?horas\b|\bpor hora\b/.test(n)) return "pacote_horas";
  if (/\bkm\s*livre\b/.test(n)) return "km_livre";
  return undefined;
}

function reais(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function linhaDoDia(dia: { data: string; valor_diario: number | null; tabela: string | null }): string {
  const valor = dia.valor_diario != null ? reais(dia.valor_diario) : "sem valor";
  const tabela = dia.tabela ? ` (${dia.tabela})` : "";
  return `${dia.data}: ${valor}${tabela}`;
}

function blocoDoPlano(plano: PlanoDaCotacao): string {
  const linhas = [
    `${plano.plano_nome ?? plano.plano_id}: ${plano.diarias ?? "?"} diárias, total ${plano.total != null ? reais(plano.total) : "sem total"}`,
  ];
  if (plano.valor_pix != null) {
    const pct = plano.pix_percentual != null ? ` ${plano.pix_percentual}%` : "";
    linhas.push(`Pix${pct}: ${reais(plano.valor_pix)}`);
  }
  if (plano.valor_com_desconto != null) {
    const pct = plano.desconto_percentual != null ? ` ${plano.desconto_percentual}%` : "";
    const min = plano.desconto_min_diarias != null ? ` a partir de ${plano.desconto_min_diarias} diárias` : "";
    linhas.push(`desconto${pct}${min}: ${reais(plano.valor_com_desconto)}`);
  }
  if (plano.km_texto) linhas.push(plano.km_texto);
  if (plano.dias.length > 0) linhas.push(`dia a dia: ${plano.dias.map(linhaDoDia).join("; ")}`);
  return linhas.join(". ");
}

export function textoDaCotacao(cotacao: CotacaoFechada): string {
  const cabeca = [
    FALA_COTACAO_FECHADA,
    `Carro: ${cotacao.modelo ?? "não veio"}.`,
    `Retirada: ${cotacao.inicio ?? "não veio"}. Devolução: ${cotacao.fim ?? "não veio"}.`,
  ];
  if (cotacao.situacao === "indisponivel") {
    cabeca.push("Situação: indisponível. Não diga que está livre.");
  } else if (cotacao.situacao === "disponivel") {
    cabeca.push("Situação: disponível.");
  }
  if (cotacao.escolher) {
    cabeca.push("Há mais de um plano. Não escolha sozinho. Fale cada plano e pergunte o tipo de km.");
    for (const plano of cotacao.planos) cabeca.push(blocoDoPlano(plano));
    return cabeca.join("\n");
  }
  if (cotacao.diarias != null) cabeca.push(`Diárias: ${cotacao.diarias}.`);
  if (cotacao.dias.length > 0) cabeca.push(`Dia a dia: ${cotacao.dias.map(linhaDoDia).join("; ")}.`);
  if (cotacao.total != null) cabeca.push(`Total: ${reais(cotacao.total)}.`);
  if (cotacao.valor_pix != null) {
    const pct = cotacao.pix_percentual != null ? ` (${cotacao.pix_percentual}%)` : "";
    cabeca.push(`Pix${pct}: ${reais(cotacao.valor_pix)}.`);
  }
  if (cotacao.valor_com_desconto != null) {
    const pct = cotacao.desconto_percentual != null ? ` ${cotacao.desconto_percentual}%` : "";
    const min = cotacao.desconto_min_diarias != null
      ? ` a partir de ${cotacao.desconto_min_diarias} diárias`
      : "";
    cabeca.push(`Desconto${pct}${min}: ${reais(cotacao.valor_com_desconto)}.`);
  }
  return cabeca.join("\n");
}
