import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import { redirect } from "next/navigation";

import { podeAdministrarEquipe } from "@/lib/auth/concessoes";
import { lerConcessoes } from "@/lib/auth/ler-concessoes";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { InviteForm } from "./_components/InviteForm";

export const dynamic = "force-dynamic";

export default async function TeamInvitePage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  const concessoes = activeOrg ? await lerConcessoes(activeOrg.orgId, user.id) : [];
  if (!activeOrg || !podeAdministrarEquipe(activeOrg.role, concessoes)) {
    redirect("/403");
  }

  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="convite" />}
        titulo="Adicionar subusuário"
        descricao="Cadastre a pessoa com nome, telefone e o que ela faz na equipe. O e-mail é a chave de entrada. Quem recebe o link cria a senha nele."
      />
      <InviteForm />
    </div>
  );
}
