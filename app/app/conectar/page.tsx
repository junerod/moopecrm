import Link from "next/link";
import { redirect } from "next/navigation";

import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { PlugsConnected } from "@/lib/ui/icons";

import { ConectarClient } from "./_components/ConectarClient";

export const dynamic = "force-dynamic";

export default async function ConectarPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg || ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-4 sm:p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="conectar" />}
        icon={<AppIcon icon={PlugsConnected} tone="teal" size="lg" />}
        titulo="Conectar"
        descricao="O endereço desta instalação, a chave que só lê, e um recado pronto para mandar ao cliente. Quem pergunta aqui dentro usa Análise."
      />
      <p className="text-sm text-[var(--color-text-muted)]">
        A conversa por dentro, sem chave, fica em{" "}
        <Link href="/app/analise" className="underline">
          Análise
        </Link>
        .
      </p>
      <ConectarClient />
    </div>
  );
}
