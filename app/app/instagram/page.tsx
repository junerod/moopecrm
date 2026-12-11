import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PresencaClient } from "@/components/presenca/PresencaClient";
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
    <div className="flex h-full flex-col gap-6 overflow-y-auto bg-[var(--color-bg)] p-6">
      <PageHeader
        icon={<AppIcon icon={InstagramLogo} tone="violet" size="lg" />}
        titulo="Instagram"
        descricao="O que a conta conectada respondeu, o rascunho do próximo post e a leitura do que o concorrente deixou público. Nada sai sem a sua aprovação."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
        <PresencaClient />
      </Suspense>
    </div>
  );
}
