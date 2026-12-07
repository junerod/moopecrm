/**
 * A frase pronta da gestão só sai na locadora, e só com o interruptor ligado.
 * Facejus (juridico) e conexão ausente nunca passam por aqui.
 */
export function respostaDiretaDaConexao(
  conn: { kind: string; status: string; resposta_direta?: boolean | null } | null,
): boolean {
  return conn?.kind === "locadora" && conn.status === "active" && conn.resposta_direta === true;
}
