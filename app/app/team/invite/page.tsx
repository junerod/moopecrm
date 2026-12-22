import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { InviteForm } from "./_components/InviteForm";

export const dynamic = "force-dynamic";

export default async function TeamInvitePage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg || ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }

  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="convite" />}
        titulo="Adicionar subusuário"
        descricao="Cada e-mail é um subusuário e ocupa uma vaga. O responsável da empresa não conta. Quem recebe o link cria a senha nele."
      />
      <InviteForm />
    </div>
  );
}
