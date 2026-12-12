/**
 * Transcrição pedida pelo atendente, no áudio que o cliente enviou.
 *
 * O texto fica na mensagem, na tela. Não nasce mensagem de saída: quem mandou
 * o áudio não recebe a transcrição de volta.
 */

export const MARCADOR_NAO_LIDA = "[o cliente enviou uma mídia que não consegui interpretar]";

export interface AudioDaCaixa {
  direction: string;
  type: string;
  media_storage_path: string | null;
  media_derived_status: string | null;
  media_derived_text: string | null;
  revoked_at?: string | null;
}

export type PedidoDeTranscricao = "pronto" | "pedir" | "recusar";

export function pedidoDeTranscricao(msg: AudioDaCaixa): PedidoDeTranscricao {
  if (msg.revoked_at) return "recusar";
  if (msg.direction !== "inbound" || msg.type !== "audio") return "recusar";
  if (!msg.media_storage_path) return "recusar";
  const texto = (msg.media_derived_text ?? "").trim();
  if (msg.media_derived_status === "ready" && texto && texto !== MARCADOR_NAO_LIDA) return "pronto";
  return "pedir";
}
