import { redirect } from "next/navigation";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ClockCountdown } from "@/lib/ui/icons";

import { RiskRadarList } from "./_components/RiskRadarList";

export const dynamic = "force-dynamic";

export default async function RadarPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-6">
      <PageHeader
        icon={<AppIcon icon={ClockCountdown} tone="indigo" size="lg" />}
        titulo="Radar de risco"
        descricao="Quem esfriou e ainda não tem um próximo passo."
        ajuda={
          <AjudaDaTela
            testid="ajuda-radar"
            titulo="O que o radar mostra"
            texto="O sinal diz a urgência. A pessoa é o contato. Desde quando conta o tempo parado. Toque num número colorido para ver só aquele sinal."
            passos={[
              "Crítico pede ação agora. Em risco ainda dá tempo. Em voo já tem um retorno marcado.",
              "Assumir traz a conversa para você.",
              "Toque na pessoa para abrir a conversa ou o quadro.",
            ]}
            capitulo="radar"
          />
        }
      />
      <RiskRadarList />
    </div>
  );
}
