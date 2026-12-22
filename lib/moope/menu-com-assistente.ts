/**
 * A locadora manda o menu de entrada quando a conversa abre.
 * Empresa que já publicou assistente não precisa desse menu: o assistente
 * responde o que a pessoa pediu. Sem assistente, o menu continua saindo.
 */
export function menuDaLocadoraDeveCalar(
  idempotencyKey: string,
  temAssistentePublicado: boolean,
): boolean {
  return temAssistentePublicado && idempotencyKey.startsWith("crm:menu:");
}
