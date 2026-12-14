/**
 * Duas velocidades para o número ligado por QR.
 *
 * O motor do transporte já tenta de novo em 2 segundos quando a queda é
 * passageira (rede, 428, 515). Isso fica lá — não se mexe daqui. O que este
 * módulo decide é o que fazer DEPOIS que o motor desistiu (`FAILED`) ou
 * quando a sessão só está parada (`STOPPED`).
 *
 * Queda do serviço (o WhatsApp responde 503 e o aparelho continua pareado):
 * sondar de meia em meia hora, com start e SEM logout. A rajada rápida
 * durante o 503 queima o orçamento e, quando acaba, o motor cancela até o
 * religamento lento dele mesmo. A sonda é o que traz o número de volta
 * quando o serviço retorna, sem pedir QR.
 *
 * Sem pareamento (`me` ausente), QR na tela, ou banimento que já desligou
 * a credencial: não sonda. Quem religa é uma pessoa.
 */

export const INTERVALO_SONDA_MS = 30 * 60 * 1000;

export type Pareamento = "presente" | "ausente" | "desconhecido";

export type AcaoDeReligamento = "ja" | "sonda" | "esperar" | "nao";

/**
 * O que pedir ao transporte.
 *
 * `subir` basta para STOPPED: o objeto nem está na memória.
 * `parar-e-subir` é obrigatório no FAILED. O motor marca FAILED e
 * continua com a sessão na memória; POST /start responde "already
 * running" e não liga de novo. Parar tira o zumbi. Subir reaproveita
 * a credencial. Logout não entra — é ele que apaga o pareamento.
 */
export type PedidoAoTransporte = "subir" | "parar-e-subir" | "nada";

export function pedidoAoTransporte(acao: AcaoDeReligamento): PedidoAoTransporte {
  if (acao === "ja") return "subir";
  if (acao === "sonda") return "parar-e-subir";
  return "nada";
}

export function pareamentoDoMe(
  me: { id?: string | null } | null | undefined,
): Pareamento {
  const id = me?.id;
  return typeof id === "string" && id.length > 0 ? "presente" : "ausente";
}

export function decidirReligamento(input: {
  status: string;
  pareamento: Pareamento;
  agoraMs: number;
  ultimaSondaMs: number | null;
}): AcaoDeReligamento {
  const status = input.status.toUpperCase();
  if (status === "STOPPED") return "ja";
  if (status !== "FAILED") return "nao";
  if (input.pareamento !== "presente") return "nao";
  if (input.ultimaSondaMs == null) return "sonda";
  if (input.agoraMs - input.ultimaSondaMs >= INTERVALO_SONDA_MS) return "sonda";
  return "esperar";
}
