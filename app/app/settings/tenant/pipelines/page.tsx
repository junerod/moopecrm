import { redirect } from "next/navigation";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { PipelinesClient, type PipelineRow } from "./_client";

export const dynamic = "force-dynamic";

/**
 * ⚠️ A PÁGINA É manager+, O EDITOR DE VOCABULÁRIO CONTINUA admin.
 *
 * O mapeamento do funil do agente mora aqui, e a rota que o grava exige manager
 * — é configuração de operação, não de estrutura da empresa. O Painel de
 * Evolução (também manager+) manda o dono da operação para cá quando aponta a
 * lacuna; se a página seguisse admin-only, o CTA levaria metade dos usuários
 * autorizados a um 403 e o ciclo "vejo o problema → conserto" morreria no meio.
 *
 * O editor de vocabulário/custom fields NÃO afrouxou: `updatePipelineConfig`
 * continua recusando quem não é admin no servidor, e a UI dele só é renderizada
 * para admin — esconder o que a ação recusaria é honestidade, não permissão nova.
 */
export default async function PipelinesSettingsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!user.is_platform_admin && ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }
  const podeEditarConfig =
    user.is_platform_admin || ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin;

  const supabase = await createClient();
  const { data } = await supabase
    .from("crm_pipelines")
    .select("id, name, slug, vocabulary, settings")
    .eq("organization_id", activeOrg.orgId)
    .eq("is_archived", false)
    .order("position");

  const pipelines = (data ?? []) as PipelineRow[];

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-[#0b1f3a] px-4 py-4 ring-1 ring-white/15 sm:px-5">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight !text-white sm:text-2xl">Etapas do funil</h1>
          <p className="mt-1 max-w-2xl text-sm !text-white/80">
            As colunas do quadro: criar, renomear, reordenar e apagar.
            {podeEditarConfig ? " Também vocabulário, campos extras e motivos de perda." : ""}
          </p>
        </div>
        <AjudaDaTela
          tom="faixa"
          testid="ajuda-etapas"
          titulo="Como mudar as colunas"
          texto="Cada funil tem as suas colunas. O nome é o que aparece no quadro. A ordem é a seta para cima e para baixo. O papel diz se a coluna é entrada, meio ou fechamento."
          passos={[
            "Escolha o funil, se houver mais de um.",
            "Renomeie a coluna no campo Nome. A mudança vale no quadro na hora.",
            "Subir e descer mudam a ordem. Arquivar tira a coluna sem apagar o histórico.",
            "O vocabulário (lead, ganho, perdido) fica mais abaixo e só o administrador altera.",
          ]}
          capitulo="contatos-e-funis"
        />
      </header>
      <PipelinesClient pipelines={pipelines} podeEditarConfig={podeEditarConfig} />
    </div>
  );
}
