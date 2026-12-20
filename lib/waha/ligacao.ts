/**
 * A ligação entra na caixa como texto. Este módulo não envia.
 * A abertura automática, quando a loja liga o interruptor, mora em
 * `lib/inbox/enviar-abertura-ligacao.ts` e só roda na chamada encerrada
 * sem atendimento.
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

/** Aviso de chamada não é pergunta do cliente. A IA não acorda por ele. */
export function ehAvisoDeLigacao(texto: string | null | undefined): boolean {
  const t = (texto ?? "").trim();
  return (
    t === fraseDaLigacao("call.received", false) ||
    t === fraseDaLigacao("call.received", true) ||
    t === fraseDaLigacao("call.accepted", false) ||
    t === fraseDaLigacao("call.accepted", true) ||
    t === fraseDaLigacao("call.rejected", false) ||
    t === fraseDaLigacao("call.rejected", true)
  );
}

export function idExternoDaLigacao(evento: string, callId: string): string {
  return `call:${callId}:${evento}`;
}
