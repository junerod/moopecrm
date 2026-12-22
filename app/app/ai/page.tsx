import { NavHub } from "@/components/shell/NavHub";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { lerConcessoes } from "@/lib/auth/ler-concessoes";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

/**
 * Hub da área de IA.
 *
 * Substitui as abas que só apareciam para quem JÁ estava dentro de `/app/ai/*`:
 * Conhecimento, Credenciais, Uso, Casos e Alertas eram invisíveis de qualquer
 * outro lugar do sistema. Aqui as dez telas aparecem juntas, na jornada de quem
 * opera um agente — montar, ensinar, acompanhar.
 */
export default async function AiHubPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  const concessoes = activeOrg ? await lerConcessoes(activeOrg.orgId, user.id) : [];
  const acesso = activeOrg ? await lerAcesso(createAdminClient(), activeOrg.orgId, user.id) : null;

  return (
    <NavHub
      group="ia"
      isPlatformAdmin={user.is_platform_admin}
      role={activeOrg?.role ?? null}
      concessoes={concessoes}
      acesso={acesso}
      title="Agente de IA"
      subtitle="Cada linha abre uma tela. O que está ligado, pausado ou parado fica na lista de assistentes e de bots."
      apresentacao="lista"
    />
  );
}
