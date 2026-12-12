import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";
import type { CredentialRow } from "@/hooks/ai/useCredentials";
import { versaoSeguraAChave } from "@/lib/ai/credenciais/em-uso";
import { CredentialsList, type AgenteNoAr } from "./_components/CredentialsList";

export const dynamic = "force-dynamic";

const SAFE_COLUMNS =
  "id, organization_id, provider, label, api_key_last4, validated_at, validation_error, models_available, is_active, created_by, created_at, updated_at";

export default async function CredentialsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_provider_credentials_safe")
    .select(SAFE_COLUMNS)
    .eq("organization_id", activeOrg.orgId)
    .order("created_at", { ascending: false });

  // Erro de leitura não é lista vazia. Tratar os dois igual foi o que fez a
  // tela dizer "Nenhuma chave cadastrada ainda" quando a consulta falhou.
  if (error) {
    logger.error("[ai/credentials] não consegui listar as chaves", {
      organization_id: activeOrg.orgId,
      detail: error.message.slice(0, 200),
    });
    throw new Error("Não foi possível carregar as chaves de acesso à IA.");
  }

  const credentials = (data ?? []) as unknown as CredentialRow[];
  const canWrite = ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin;

  // Só a versão que responde agora segura a chave. Versão antiga não trava a lixeira.
  const usoNoAr: Record<string, AgenteNoAr[]> = {};
  if (credentials.length > 0) {
    const { data: linked } = await supabase
      .from("ai_agent_versions")
      .select(
        "id, credential_id, ai_agents!ai_agent_versions_agent_id_fkey!inner(id, name, archived_at, published_version_id)",
      )
      .eq("organization_id", activeOrg.orgId)
      .in("credential_id", credentials.map((c) => c.id));

    type LinkedRow = {
      id: string;
      credential_id: string;
      ai_agents:
        | { id: string; name: string; archived_at: string | null; published_version_id: string | null }
        | { id: string; name: string; archived_at: string | null; published_version_id: string | null }[]
        | null;
    };
    const rows = (linked ?? []) as unknown as LinkedRow[];
    for (const row of rows) {
      const agent = Array.isArray(row.ai_agents) ? row.ai_agents[0] : row.ai_agents;
      if (!versaoSeguraAChave(row.id, agent ?? null) || !agent) continue;
      const lista = usoNoAr[row.credential_id] ?? [];
      if (!lista.some((item) => item.id === agent.id)) {
        lista.push({ id: agent.id, nome: agent.name });
      }
      usoNoAr[row.credential_id] = lista;
    }
  }

  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="chaves" />}
        titulo="Chaves de acesso à IA"
        descricao="A conta de inteligência artificial é sua: você contrata direto na Anthropic, OpenAI ou Google e cola a chave aqui. Ela é guardada criptografada e nunca mais aparece na tela depois de salva — nem para você."
      />
      <CredentialsList
        orgId={activeOrg.orgId}
        initialData={credentials}
        canWrite={canWrite}
        usoNoAr={usoNoAr}
      />
    </div>
  );
}
