import { redirect } from "next/navigation";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

import { TiposDeAgendamentoClient, type TipoRow } from "./_client";

export const dynamic = "force-dynamic";

/**
 * TIPOS DE AGENDAMENTO — a configuração que o produto prometia e não tinha.
 *
 * ─── Por que aqui, e não dentro da Agenda ────────────────────────────────
 *
 * O comentário do `lib/navigation/registry.ts` já dizia, antes de esta tela
 * existir: *"Os TIPOS de agendamento e a disponibilidade — que são configuração
 * de verdade — vão para Configurações quando existirem."* A Agenda é onde o dia
 * ACONTECE; aqui é onde ele se configura.
 *
 * ─── O que estava faltando ───────────────────────────────────────────────
 *
 * A `calendar_event_types` tem dez categorias no CHECK, duração, buffers,
 * antecedência mínima, janela de agendamento e local — e não havia como criar ou
 * editar um tipo por lugar nenhum. Toda organização recebia três tipos semeados
 * (`fn_semear_tipos_de_agendamento`) e ficava com eles para sempre; uma clínica
 * que quisesse "Retorno de 15 minutos" não tinha caminho.
 */
export default async function TiposDeAgendamentoPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  // `viewer` vê a lista (é informação de operação: quanto dura uma consulta);
  // criar e alterar é `manager`, e a rota cobra de novo — a tela esconder não é
  // autorização, é cortesia.
  const podeEditar = user.is_platform_admin || ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager;

  const supabase = await createClient();
  const [{ data: tipos }, { data: pessoas }] = await Promise.all([
    supabase
      .from("calendar_event_types")
      .select(
        "id, name, slug, description, category, duration_minutes, location_kind, location_details, default_owner_user_id, requires_confirmation, is_active",
      )
      .eq("organization_id", activeOrg.orgId)
      .order("is_active", { ascending: false })
      .order("name"),
    supabase
      .from("user_organizations")
      .select("user_id, role")
      .eq("organization_id", activeOrg.orgId)
      .is("revoked_at", null),
  ]);

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-[#0b1f3a] px-4 py-4 ring-1 ring-white/15 sm:px-5">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight !text-white sm:text-2xl">Tipos de agendamento</h1>
          <p className="mt-1 max-w-2xl text-sm !text-white/80">
            O que se pode marcar, quanto dura e quem atende. É isto que a tela de marcar e o
            agente de IA oferecem ao cliente.
          </p>
        </div>
        <AjudaDaTela
          tom="faixa"
          testid="ajuda-tipos-agenda"
          titulo="Como criar um tipo"
          texto="Um tipo é o que a pessoa marca: consulta, visita, retorno. Sem um responsável, a agenda não mostra horário — o aviso fica na própria linha."
          passos={[
            "Novo tipo de agendamento pede nome, categoria, duração e local.",
            "Escolha quem atende. Sem responsável, o tipo não aparece para marcar.",
            "Desativar esconde o tipo sem apagar o que já foi marcado.",
            "A tela da Agenda usa exatamente estes tipos.",
          ]}
          capitulo="primeiro-acesso"
        />
      </header>
      <TiposDeAgendamentoClient
        tiposIniciais={(tipos ?? []) as TipoRow[]}
        pessoas={(pessoas ?? []).map((p) => ({ id: String(p.user_id), papel: String(p.role) }))}
        podeEditar={podeEditar}
      />
    </div>
  );
}
