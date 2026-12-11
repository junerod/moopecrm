/**
 * A chave só fica presa na versão que responde agora.
 * Versão antiga (superseded, rascunho, arquivo) não trava a lixeira:
 * senão, trocar a chave do agente e publicar nunca libera a anterior.
 */
export interface AgenteDaVersao {
  archived_at: string | null;
  published_version_id: string | null;
}

export function versaoSeguraAChave(
  versaoId: string,
  agente: AgenteDaVersao | null,
): boolean {
  if (!agente || agente.archived_at) return false;
  return agente.published_version_id === versaoId;
}
