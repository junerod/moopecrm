import { redirect } from "next/navigation";

import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { ChartLineUp } from "@/lib/ui/icons";
import { AppIcon } from "@/components/ds/AppIcon";

import { AnaliseClient } from "./_components/AnaliseClient";

export const dynamic = "force-dynamic";

export default async function AnalisePage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg || ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-4 sm:p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="analise" />}
        icon={<AppIcon icon={ChartLineUp} tone="blue" size="lg" />}
        titulo="Análise"
        descricao="O retrato é calculado sem inteligência. O chat usa o modelo que esta empresa já conectou e só lê — não manda mensagem e não move o funil."
      />
      <AnaliseClient />
    </div>
  );
}
