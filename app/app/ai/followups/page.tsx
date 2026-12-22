import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { podeGravarBot } from "@/lib/auth/concessoes";
import { assistentesLigados, lerConcessoes } from "@/lib/auth/ler-concessoes";
import { createClient } from "@/lib/supabase/server";
import type { FollowupFlowPointerRow } from "@/hooks/followup/useFollowupFlows";
import { AppIcon } from "@/components/ds/AppIcon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TomDs } from "@/lib/design-system/tones";
import { Clock, FlowArrow, Lightning, ListChecks, Robot } from "@/lib/ui/icons";
import { packEstaAtivo } from "@/lib/business-packs/apresentacao";
import { resolverPack } from "@/lib/business-packs/catalogo";
import { lerPackGravado } from "@/lib/business-packs/perfil";
import { titulosDosTemplatesDoFluxo } from "@/lib/business-packs/sementes";
import { montarFluxosNaTela } from "@/lib/negocio/fluxos-do-pack";
import {
  ehFollowupDeSilencio,
  horasDoFollowup,
  TITULO_TEMPLATE_FOLLOWUP_24H,
} from "@/lib/negocio/followup-24h";

import { FlowsList } from "./_components/FlowsList";
import { BotsHero } from "./_components/BotsHero";
import { AtalhosDeBot } from "./_components/AtalhosDeBot";
import { ProntasTab } from "./_components/ProntasTab";
import { QueueTab } from "./_components/QueueTab";

export const dynamic = "force-dynamic";

const PORTAS: Array<{
  value: string;
  nome: string;
  detalhe: string;
  icon: typeof Robot;
  tone: TomDs;
}> = [
  { value: "bots", nome: "Bots", detalhe: "Menu da primeira mensagem", icon: Robot, tone: "cyan" },
  { value: "prontas", nome: "Prontas", detalhe: "Lembretes já escritos", icon: Lightning, tone: "teal" },
  { value: "minhas", nome: "Recados", detalhe: "Se o cliente sumir", icon: Clock, tone: "amber" },
  { value: "avancado", nome: "Avançado", detalhe: "Quadro de etapas", icon: FlowArrow, tone: "indigo" },
  { value: "fila", nome: "Fila", detalhe: "O que está para sair", icon: ListChecks, tone: "blue" },
];

const FLOW_COLUMNS =
  "id, name, status, active_version_id, handoff_policy, trigger_config, purpose, updated_at";

export default async function FollowupFlowsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  // Fluxos (edição) segue exigindo manager+; a Fila (leitura) é de qualquer
  // member — o gate por tela fica dentro das abas (canWrite), não na rota.

  const supabase = await createClient();
  const { data } = await supabase
    .from("followup_flow_pointers")
    .select(FLOW_COLUMNS)
    .eq("organization_id", activeOrg.orgId)
    .order("updated_at", { ascending: false });

  const flows = (data ?? []) as unknown as FollowupFlowPointerRow[];
  const concessoes = await lerConcessoes(activeOrg.orgId, user.id);
  const ligados = await assistentesLigados(activeOrg.orgId);
  const canWrite =
    user.is_platform_admin || podeGravarBot(activeOrg.role, concessoes, ligados);
  const silencio = flows.find((f) =>
    ehFollowupDeSilencio({
      name: f.name,
      status: f.status,
      trigger_config: (f as { trigger_config?: unknown }).trigger_config,
    }),
  );
  const silencioAtivo = silencio?.status === "active";
  const { data: templatePronto } = await supabase
    .from("message_templates")
    .select("body")
    .eq("organization_id", activeOrg.orgId)
    .eq("title", TITULO_TEMPLATE_FOLLOWUP_24H)
    .maybeSingle();
  const mensagemInicial =
    typeof templatePronto?.body === "string" ? templatePronto.body : undefined;
  const horasInicial = horasDoFollowup(
    (silencio as { trigger_config?: unknown } | undefined)?.trigger_config,
  );

  const { data: orgRow } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", activeOrg.orgId)
    .maybeSingle();
  const pack = lerPackGravado(orgRow?.settings);
  const definition = pack && packEstaAtivo(pack) ? resolverPack(pack.id) : null;
  let fluxosDoPack: ReturnType<typeof montarFluxosNaTela> = [];
  if (definition && pack) {
    const fluxoIds = Object.values(pack.artifacts.followup_keys);
    const titulos = definition.followups.flatMap((f) => titulosDosTemplatesDoFluxo(f));
    const [pointersPack, templatesPack] = await Promise.all([
      fluxoIds.length
        ? supabase
            .from("followup_flow_pointers")
            .select("id, status")
            .eq("organization_id", activeOrg.orgId)
            .in("id", fluxoIds)
        : Promise.resolve({ data: [] as Array<{ id: string; status: string | null }> }),
      titulos.length
        ? supabase
            .from("message_templates")
            .select("title, body")
            .eq("organization_id", activeOrg.orgId)
            .in("title", titulos)
        : Promise.resolve({ data: [] as Array<{ title: string | null; body: string | null }> }),
    ]);
    fluxosDoPack = montarFluxosNaTela(
      definition,
      pack.artifacts,
      pointersPack.data ?? [],
      templatesPack.data ?? [],
    );
  }

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-6">
      <BotsHero />
      <Tabs defaultValue={silencioAtivo ? "minhas" : "bots"} className="flex flex-1 flex-col gap-4">
        <TabsList className="!grid !h-auto !w-full !max-w-none !grid-cols-2 !gap-2 !overflow-visible !bg-transparent !p-0 sm:!grid-cols-3 lg:!grid-cols-5">
          {PORTAS.map((porta) => (
            <TabsTrigger
              key={porta.value}
              value={porta.value}
              className="!h-auto !w-full !flex-col !items-start !justify-start !gap-2 !whitespace-normal !rounded-xl !border !border-[var(--color-border)] !bg-[var(--color-surface)] !px-3 !py-3 !text-left !shadow-none data-[state=active]:!border-[var(--moope-primary)] data-[state=active]:!bg-[var(--moope-primary-bg)] data-[state=active]:!shadow-none"
            >
              <span className="flex items-center gap-2">
                <AppIcon icon={porta.icon} tone={porta.tone} size="sm" />
                <span className="text-sm font-semibold text-[var(--color-text)]">{porta.nome}</span>
              </span>
              <span className="text-xs font-normal leading-snug text-[var(--color-text-muted)]">{porta.detalhe}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="prontas" className="mt-0">
          <ProntasTab
            jaAtivo={silencioAtivo}
            canWrite={canWrite}
            mensagemInicial={mensagemInicial}
            horasInicial={horasInicial}
            fluxosDoPack={fluxosDoPack}
          />
        </TabsContent>
        <TabsContent value="bots" className="mt-0 space-y-6">
          <AtalhosDeBot canWrite={canWrite} />
          <FlowsList initialData={flows} canWrite={canWrite} purpose="bot" />
        </TabsContent>
        <TabsContent value="minhas" className="mt-0">
          <FlowsList initialData={flows} canWrite={canWrite} />
        </TabsContent>
        <TabsContent value="avancado" className="mt-0">
          <FlowsList initialData={flows} canWrite={canWrite} modo="quadro" />
        </TabsContent>
        <TabsContent value="fila" className="mt-0">
          <QueueTab canWrite={canWrite} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
