/**
 * O que a tela precisa dizer quando o período pedido não é o período mostrado.
 *
 * A rota recorta em silêncio (90 dias, data futura, início depois do fim).
 * Sem este texto, a pessoa pesquisa um ano e lê um número de 90 dias como se
 * fosse o ano inteiro.
 */

const DIA = 86_400_000;
export const MAX_DIAS = 90;

export function avisosDoPeriodo(input: {
  pedidoDe?: string;
  pedidoAte?: string;
  mostradoDe: string;
  mostradoAte: string;
  hoje: string;
  linhas: number;
  tetoDeLinhas: number;
}): string[] {
  const avisos: string[] = [];
  if (input.pedidoDe && input.pedidoAte && input.pedidoDe > input.pedidoAte) {
    avisos.push("A data inicial estava depois da final. A tela mostrou um dia só.");
  } else if (input.pedidoDe && input.pedidoAte) {
    const de = Date.parse(`${input.pedidoDe}T00:00:00.000Z`);
    const ate = Date.parse(`${input.pedidoAte}T00:00:00.000Z`);
    const dias = Math.round((ate - de) / DIA) + 1;
    if (dias > MAX_DIAS) {
      avisos.push(
        `O intervalo tinha ${dias.toLocaleString("pt-BR")} dias. A tela mostra no máximo ${MAX_DIAS}, de ${input.mostradoDe} até ${input.mostradoAte}.`,
      );
    }
  }
  if (input.pedidoAte && input.pedidoAte > input.hoje) {
    avisos.push("A data final estava no futuro. A conta para em hoje.");
  }
  if (input.linhas >= input.tetoDeLinhas) {
    avisos.push(
      "Há chamadas demais neste período e a lista foi cortada. O número pode estar menor do que o real. Encurte as datas.",
    );
  }
  return avisos;
}
