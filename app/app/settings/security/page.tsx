import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { empresaExigeMfa } from "@/lib/auth/politica-mfa";
import { requireAuth, isMfaEnrolled, resolveActiveOrg, requiresMfa } from "@/lib/auth/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ShieldCheck } from "@/lib/ui/icons";

import { TrocarSenhaForm } from "@/app/app/settings/profile/_senha";

import { SecurityClient } from "./_client";

export const dynamic = "force-dynamic";

/**
 * SEGURANÇA — e, desde esta rodada, o lugar ONDE a verificação em duas etapas
 * se liga e se desliga.
 *
 * A tela existia e não fazia nem uma coisa nem outra: dizia "Ativado/Não
 * ativado" e, quando não ativado, mandava "Faça login novamente para iniciar o
 * enrolamento" — porque o ÚNICO ponto de cadastro do produto era o bloqueador de
 * tela cheia que aparecia sozinho para todo admin. Com o cadastro virando
 * opcional, essa tela passaria a ser um beco: sem um botão aqui, a verificação
 * ficaria inalcançável para quem quisesse usá-la.
 */
export default async function SecurityPage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  const enrolled = await isMfaEnrolled();

  let empresaExige = false;
  if (org) {
    const { data } = await createAdminClient()
      .from("organizations")
      .select("settings")
      .eq("id", org.orgId)
      .maybeSingle();
    empresaExige = empresaExigeMfa(data?.settings);
  }

  // A mesma função que o layout usa para decidir o bloqueio — a tela não pode
  // ter uma segunda noção de "é obrigatório", ou ofereceria desligar o que o
  // layout volta a exigir no próximo carregamento.
  const obrigatorio = await requiresMfa(org?.role, user.is_platform_admin, user.id, org?.orgId);

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="seguranca" />}
        icon={<AppIcon icon={ShieldCheck} tone="blue" size="lg" />}
        titulo="Segurança"
        descricao="Senha de entrada, verificação em duas etapas e sessões abertas."
      />

      <TrocarSenhaForm />

      <SecurityClient
        mfaEnrolled={enrolled}
        obrigatorio={obrigatorio}
        podeExigirDaEquipe={org?.role === "admin"}
        empresaExige={empresaExige}
      />
    </div>
  );
}
