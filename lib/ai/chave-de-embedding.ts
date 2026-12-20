/**
 * A chave que indexa e consulta a base precisa ser a MESMA. Sem
 * `OPENAI_API_KEY` / gateway no ambiente, a instalação self-host guarda a
 * chave em `ai_provider_credentials`. O indexador já lia essa chave; a
 * consulta chamava `embedText` sem ela e falhava fechado (`embed_unavailable`).
 */
import { loadActiveProviderKey } from "@/lib/ai/credentials";
import { isEmbeddingProviderConfigured } from "@/lib/ai/gateway";

export async function chaveDeEmbeddingDaOrg(organizationId: string): Promise<string | undefined> {
  if (isEmbeddingProviderConfigured()) return undefined;
  try {
    const chave = await loadActiveProviderKey(organizationId, "openai");
    return chave ?? undefined;
  } catch {
    return undefined;
  }
}
