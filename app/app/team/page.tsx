import Link from "next/link";

import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { UsersThree } from "@/lib/ui/icons";

import { AssentosDaEquipe } from "./_components/AssentosDaEquipe";
import { AttendantsClient } from "./_components/AttendantsClient";
import { TeamMembersClient } from "./_components/TeamMembersClient";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  const isAdmin = !!activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin;
  const isManager = !!activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager;

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="equipe" />}
        icon={<AppIcon icon={UsersThree} tone="teal" size="lg" />}
        titulo="Equipe"
        descricao="Gestão de membros, roles e atendimento do tenant."
        acoes={
          isAdmin ? (
            <Button asChild className="shrink-0">
              <Link href="/app/team/invite">Convidar membros</Link>
            </Button>
          ) : null
        }
      />

      <AssentosDaEquipe />

      <Tabs defaultValue="members" className="flex flex-1 flex-col">
        <TabsList>
          <TabsTrigger value="members">Membros</TabsTrigger>
          <TabsTrigger value="attendants">Atendimento</TabsTrigger>
        </TabsList>
        <TabsContent value="members" className="mt-4">
          <TeamMembersClient currentUserId={user.id} canManage={isAdmin} />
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
