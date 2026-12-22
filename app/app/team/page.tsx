import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { podeAdministrarEquipe } from "@/lib/auth/concessoes";
import { lerConcessoes } from "@/lib/auth/ler-concessoes";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { redirect } from "next/navigation";
import { UsersThree } from "@/lib/ui/icons";

import { AssentosDaEquipe } from "./_components/AssentosDaEquipe";
import { BotaoDeSubusuario } from "./_components/BotaoDeSubusuario";
import { AttendantsClient } from "./_components/AttendantsClient";
import { TeamMembersClient } from "./_components/TeamMembersClient";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  const concessoes = activeOrg ? await lerConcessoes(activeOrg.orgId, user.id) : [];
  const isAdmin = !!activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin;
  const canManage = !!activeOrg && podeAdministrarEquipe(activeOrg.role, concessoes);
  const isManager = !!activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager;
  if (!isManager && !canManage && !user.is_platform_admin) redirect("/403");

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="equipe" />}
        icon={<AppIcon icon={UsersThree} tone="teal" size="lg" />}
        titulo="Equipe"
        descricao="O responsável e os subusuários. A função é o trabalho. O acesso diz o que cada um vê, consulta ou opera — inclusive quais funis."
        acoes={canManage ? <BotaoDeSubusuario /> : null}
      />

      <AssentosDaEquipe />

      <Tabs defaultValue="members" className="flex flex-1 flex-col">
        <TabsList>
          <TabsTrigger value="members">Membros</TabsTrigger>
          <TabsTrigger value="attendants">Atendimento</TabsTrigger>
        </TabsList>
        <TabsContent value="members" className="mt-4">
          <TeamMembersClient currentUserId={user.id} canManage={canManage} podeDelegar={isAdmin} />
        </TabsContent>
        <TabsContent value="attendants" className="mt-4">
          {isManager ? (
            <AttendantsClient canManage={isManager} />
          ) : (
            <p className="text-sm text-muted-foreground">
              A gestão de atendimento está disponível para gerentes e administradores.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
