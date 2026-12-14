import type { Pareamento } from "./religamento";

/**
 * Quando a reconexão deve DESCARTAR a credencial pareada (logout no
 * transporte) antes de subir de novo.
 *
 * O modo suave (stop + start) reaproveita o que está em disco. Isso é o
 * certo depois de um restart do container e depois de um 503: o aparelho
 * continua pareado (`me` presente) e o logout apagaria o número que ia
 * voltar sozinho.
 *
 * Logout só quando o transporte confirma que não há mais aparelho
 * (`ausente`) — aí o start suave nunca emite QR — ou quando a pessoa
 * pediu `force` na tela do código.
 */
export function deveDescartarCredencial(
  status: string | null | undefined,
  force: boolean,
  pareamento: Pareamento,
): boolean {
  if (force) return true;
  if ((status ?? "").toUpperCase() !== "FAILED") return false;
  return pareamento === "ausente";
}
