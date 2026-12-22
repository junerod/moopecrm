/**
 * Cota de subusuários. O responsável não ocupa vaga.
 * Convite ainda não aceito ocupa, senão o lote estoura no aceite.
 */

export const ASSENTOS_PADRAO = 5;

export function subusuariosUsados(membrosAtivos: number, convitesPendentes: number): number {
  const alemDoResponsavel = Math.max(0, membrosAtivos - 1);
  return alemDoResponsavel + Math.max(0, convitesPendentes);
}

export function cabeMaisAssento(input: {
  limite: number;
  membrosAtivos: number;
  convitesPendentes: number;
  novos: number;
}): boolean {
  if (input.novos < 1) return true;
  return (
    subusuariosUsados(input.membrosAtivos, input.convitesPendentes) + input.novos <=
    input.limite
  );
}
