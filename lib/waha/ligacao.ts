/**
 * A ligação entra na caixa como texto. Não sai mensagem para o cliente:
 * um "oi, vi sua ligação" automático é o que parece spam.
 *
 * A aba Ligações lê estas duas chaves em `conversations.metadata`.
 * `ligacao_perdida_em` some quando alguém responde (o carimbo da mensagem
 * de saída tira a chave) ou quando a mesma chamada é atendida no celular.
 */
export const CHAVE_LIGACAO_PERDIDA = "ligacao_perdida_em";
export const CHAVE_LIGACAO_ATENDIDA = "ligacao_atendida_id";

export function ligacaoPerdidaEm(metadata: Record<string, unknown> | null | undefined): string | null {
  const v = metadata?.[CHAVE_LIGACAO_PERDIDA];
  return typeof v === "string" && v.length > 0 ? v : null;
}

/**
 * received = ainda tocando, não é perdida.
 * rejected sem accepted desta chamada = perdida.
 * accepted desta chamada = atendida, sai da lista.
 * rejected depois do accepted da MESMA chamada = desligou, não é perdida.
 */
export function metadataDepoisDaLigacao(
  metadata: Record<string, unknown>,
  evento: string,
  callId: string,
  em: string,
): Record<string, unknown> {
  const next = { ...metadata };
  if (evento === "call.accepted") {
    next[CHAVE_LIGACAO_ATENDIDA] = callId;
    delete next[CHAVE_LIGACAO_PERDIDA];
    return next;
  }
  if (evento === "call.rejected" && next[CHAVE_LIGACAO_ATENDIDA] !== callId) {
    next[CHAVE_LIGACAO_PERDIDA] = em;
  }
  return next;
}

export function fraseDaLigacao(evento: string, video: boolean): string | null {
  const meio = video ? "vídeo" : "voz";
  if (evento === "call.received") {
    return `Ligação de ${meio}. A pessoa chamou neste WhatsApp.`;
  }
  if (evento === "call.accepted") {
    return `Ligação de ${meio} atendida no celular.`;
  }
  if (evento === "call.rejected") {
    return `Ligação de ${meio} encerrada.`;
  }
  return null;
}

export function idExternoDaLigacao(evento: string, callId: string): string {
  return `call:${callId}:${evento}`;
}
