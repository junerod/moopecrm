import Link from "next/link";
import { redirect } from "next/navigation";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { Kanban } from "@/lib/ui/icons";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { lerInboundPipelineId } from "@/lib/leads/funil-de-nascimento";
import { createClient } from "@/lib/supabase/server";
import { FunisClient, type FunilDaLista } from "./_client";

export const dynamic = "force-dynamic";

/**
 * A lista de funis — e o lugar onde eles se gerenciam.
 *
 * ⚠️ O FILTRO DE `organization_id` NÃO É REDUNDANTE COM A RLS, e a falta dele era
 * um bug visível: a policy `crm_pipelines_select` libera TODAS as organizações do
 * usuário (`organization_id in fn_user_org_ids()`) e libera tudo para
 * `fn_is_platform_admin()`. Quem participa de duas organizações via as duas
 * listas misturadas — e como o gatilho `trg_seed_default_pipeline_for_org` semeia
 * um funil "Pedidos" em toda organização nova, a tela mostrava várias linhas
 * idênticas, indistinguíveis, cada uma levando a um quadro diferente. A RLS
 * responde "pode ver?"; a tela precisa responder "quer ver agora?".
 *
 * ⚠️ A LEITURA É ABERTA, A ESCRITA É manager+. Ver a lista e abrir o quadro é
 * trabalho de qualquer papel; criar, renomear, reordenar e arquivar é
 * configuração — e é o que `requireRole("manager")` cobra nas rotas.
 * `podeGerenciar` usa o MESMO critério delas (o papel na organização ativa, sem
 * atalho de platform admin, que as rotas não concedem por padrão): mostrar um
 * botão que o servidor recusaria seria prometer o que não se cumpre.
 */
export default async function KanbanPickerPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const supabase = await createClient();
  const [{ data }, { data: orgRow }] = await Promise.all([
    supabase
      .from("crm_pipelines")
      .select("id, name, slug, description, position, is_default")
      .eq("organization_id", activeOrg.orgId)
      .eq("is_archived", false)
      .order("position"),
    supabase.from("organizations").select("settings").eq("id", activeOrg.orgId).maybeSingle(),
  ]);

  const funis = (data ?? []) as FunilDaLista[];
  const podeGerenciar = ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager;
  const inboundPipelineId = lerInboundPipelineId(orgRow?.settings);

  return (
    <div className="flex h-full flex-col gap-4 bg-[var(--color-bg)] p-4 sm:p-6">
      <header className="flex flex-col gap-4 rounded-2xl bg-[#0b1f3a] px-4 py-5 text-white ring-1 ring-white/15 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10">
            <Kanban size={26} weight="duotone" className="!text-white" aria-hidden />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight !text-white">Funis</h1>
            <p className="mt-1 text-sm !text-white/80">
              Cada processo tem o seu quadro. A estrela amarela é o padrão. Toque na estrela vazia para marcar outro.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <AjudaDaTela
            tom="faixa"
            testid="ajuda-funis"
            titulo="Como usar os funis"
            texto="Cada funil é um quadro de etapas. A estrela amarela, preenchida, é o funil padrão: o sistema usa ele quando não há outro destino. A estrela vazia, com traço preto, ainda não é o padrão. Toque nela para marcar."
            passos={[
              "Abra o quadro para ver as pessoas e arrastar o card de uma coluna para outra.",
              "Mudar colunas troca o nome e a ordem das etapas deste funil.",
              "Renomear muda só o nome do quadro.",
              "A faixa Novos contatos mostra onde uma conversa nova vira card, quando existe mais de um funil.",
              "Arquivar tira o funil da lista. O histórico fica guardado. O funil padrão e o último funil não saem.",
            ]}
            capitulo="contatos-e-funis"
          />
          <Link
            href="/app/settings/tenant/pipelines"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold !text-[#0b1f3a]"
          >
            Mudar as colunas
          </Link>
        </div>
      </header>

      <FunisClient
        funis={funis}
        podeGerenciar={podeGerenciar}
        inboundPipelineId={inboundPipelineId}
      />
    </div>
  );
}
