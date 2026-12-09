/**
 * Uma empresa tem uma conexão. Locadora e escritório não dividem a mesma linha:
 * trocar o tipo apagaria o endereço da frota ou a chave do escritório.
 */
export type PortaDaConexao = "livre" | "escritorio" | "locadora";

export function portaDaConexao(kind: string | null | undefined): PortaDaConexao {
  if (kind === "juridico") return "escritorio";
  if (kind === "locadora") return "locadora";
  return "livre";
}
