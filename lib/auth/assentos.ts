/**
 * Cota de subusuários. O responsável não ocupa vaga.
 * Convite ainda não aceito ocupa, senão o lote estoura no aceite.
 */

export const ASSENTOS_PADRAO = 5;

export function subusuariosUsados(membrosAtivos: number, convitesPendentes: number): number {
  const alemDoResponsavel = Math.max(0, membrosAtivos - 1);
  return alemDoResponsavel + Math.max(0, convitesPendentes);
}

/**
 * O responsável gravado vale se ainda está na empresa.
 * Sem isso, a pessoa mais antiga. Ela não ocupa vaga.
 */
export function responsavelUserId(
  membros: ReadonlyArray<{ user_id: string; accepted_at: string | null; created_at: string }>,
  escolhido?: string | null,
): string | null {
  if (escolhido && membros.some((membro) => membro.user_id === escolhido)) {
    return escolhido;
  }
  const ordenados = [...membros].sort((a, b) => {
    const quandoA = a.accepted_at ?? a.created_at;
    const quandoB = b.accepted_at ?? b.created_at;
    if (quandoA !== quandoB) return quandoA < quandoB ? -1 : 1;
    return a.user_id < b.user_id ? -1 : 1;
  });
  return ordenados[0]?.user_id ?? null;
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
