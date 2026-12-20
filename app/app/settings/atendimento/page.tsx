/**
 * Configurações → Distribuição de atendimento (issue #144).
 *
 * A TELA QUE FALTAVA. O rodízio entre atendentes (`settings.routing.mode =
 * round_robin`, worker em `lib/routing/`) e a restrição de visibilidade por
 * atendente (`settings.visibility_mode`, RLS em `fn_can_view_lead` /
 * `fn_can_view_conversation`) existem inteiros no backend desde a fase G4/G5 —
 * e não havia UMA tela no produto que os ligasse. Medido antes de escrever:
 * nenhum arquivo de `app/` ou `components/` consumia `/api/v1/settings/routing`,
 * e `visibility_mode` só aparecia sendo LIDO em `app/app/layout.tsx`.
 *
 * Num produto self-host isso equivale a a feature não existir: a única forma de
 * ligar era `UPDATE` à mão no Postgres. É o anti-exemplo literal de "toda
 * configuração tem superfície" (`docs/doctrine/restricao-de-canal.md`).
 *
 * Gate = manager+, que é o que a matriz da spec 13 §4 dá para
 * "atendimento/routing" — a mesma linha cobre as duas chaves.
 */
import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { DEFAULT_VISIBILITY_MODE, ROLE_RANK, type VisibilityMode } from "@/lib/auth/types";
import { lerAiMode } from "@/lib/ai/execucao/modos";
import { cicloSdrLigado } from "@/lib/comercial/ciclo-sdr";
import { routingConfigSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { RecomecarFila } from "@/components/inbox/RecomecarFila";
import { Card } from "@/components/ui/card";
import { AiModeForm } from "./_ai-mode";
import { CicloSdrForm } from "./_ciclo-sdr";
import { AtendimentoForm } from "./_form";

export const dynamic = "force-dynamic";

export default async function AtendimentoSettingsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!user.is_platform_admin && ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", activeOrg.orgId)
    .maybeSingle();

  const settings = ((data?.settings as Record<string, unknown> | null) ?? {}) as {
    routing?: unknown;
    visibility_mode?: VisibilityMode;
    ai_mode?: unknown;
  };
  // `.catch(...)`: config antiga ou corrompida no jsonb não pode derrubar a
  // tela que serve justamente para consertá-la.
  const routing = routingConfigSchema.catch(routingConfigSchema.parse({})).parse(settings.routing ?? {});

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="distribuicao" />}
        titulo="Distribuição de atendimento"
        descricao="Quem recebe cada cliente novo, e o que cada atendente enxerga."
      />

      <AtendimentoForm
        initial={{ ...routing, visibility_mode: settings.visibility_mode ?? DEFAULT_VISIBILITY_MODE }}
      />

      {user.is_platform_admin || ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin ? (
        <Card className="max-w-2xl space-y-4 border-error/40 p-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Fila do WhatsApp</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Zerar a fila guarda o histórico em Fechadas. Limpar a caixa apaga as conversas. As
              duas pedem confirmação de novo. O mesmo painel abre pela engrenagem da Caixa de
              entrada. Só o administrador.
            </p>
          </div>
          <RecomecarFila />
        </Card>
      ) : null}

      <AiModeForm initial={{ configured: lerAiMode(settings.ai_mode) }} />

      <CicloSdrForm initial={{ ligado: cicloSdrLigado(settings) }} />
    </div>
  );
}
