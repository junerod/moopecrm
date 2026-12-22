import { redirect } from "next/navigation";

import Link from "next/link";

import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppCard } from "@/components/ds/AppCard";
import { PageHeader } from "@/components/ds/PageHeader";
import { exigeVerModulo } from "@/lib/auth/abrir-tela";
import { veNoDiagnostico } from "@/lib/analise/recorte";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { lerModulos } from "@/lib/catalogo/store";
import { ChartLineUp } from "@/lib/ui/icons";
import { AppIcon } from "@/components/ds/AppIcon";
import { createAdminClient } from "@/lib/supabase/admin";

import { AnaliseClient } from "./_components/AnaliseClient";

export const dynamic = "force-dynamic";

export default async function AnalisePage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/403");
  await exigeVerModulo("analise", "manager");
  const acesso = await lerAcesso(createAdminClient(), activeOrg.orgId, user.id);
  const veAtendimento = veNoDiagnostico(acesso, "atendimento", activeOrg.role);
  const veFunis = veNoDiagnostico(acesso, "funis", activeOrg.role);
  const modulos = await lerModulos(createAdminClient(), activeOrg.orgId);
  if (!modulos.diagnostico) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
        <PageHeader
          icon={<AppIcon icon={ChartLineUp} tone="blue" size="lg" />}
          titulo="Diagnóstico"
          descricao="Esta função está desligada. O menu e o botão do início aparecem quando um administrador liga."
        />
        <AppCard testid="diagnostico-desligado">
          <p className="text-sm text-[var(--color-text-muted)]">
            Quem administra liga em{" "}
            <Link href="/app/settings/modulos" className="underline">
              Módulos
            </Link>
            .
          </p>
        </AppCard>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-4 sm:p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="analise" />}
        icon={<AppIcon icon={ChartLineUp} tone="blue" size="lg" />}
        titulo="Diagnóstico"
        descricao="O retrato é calculado sem inteligência. O chat usa o modelo que esta empresa já conectou e só lê — não manda mensagem e não move o funil."
      />
      <AnaliseClient veAtendimento={veAtendimento} veFunis={veFunis} />
    </div>
  );
}
