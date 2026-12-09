/**
 * A ligação entra na caixa como texto. Não sai mensagem para o cliente:
 * um "oi, vi sua ligação" automático é o que parece spam.
 */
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
