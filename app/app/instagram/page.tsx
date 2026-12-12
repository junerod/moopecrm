import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PresencaClient } from "@/components/presenca/PresencaClient";
import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { InstagramLogo } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";

export default async function InstagramPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!user.is_platform_admin && ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto bg-[var(--color-bg)] p-4 md:gap-6 md:p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="instagram" />}
        icon={<AppIcon icon={InstagramLogo} tone="violet" size="lg" />}
        titulo="Instagram"
        descricao="Posts da conta, o que vai publicar e os anúncios do Meta Business."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
        <PresencaClient />
      </Suspense>
    </div>
  );
}
