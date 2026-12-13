import { redirect } from "next/navigation";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";

import { TemplatesClient } from "./_components/TemplatesClient";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app/inbox");
  const canShare = ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager;

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-4 sm:p-6">
      {/* "Respostas rápidas", não "Templates": estes são scripts do atendente,
          consumidos pelo composer do inbox. O nome "Templates" pertence aos da
          Meta (HSM), em Canais, onde é o termo técnico correto. Duas telas com
          o mesmo nome e propósitos opostos confundiam. A URL não muda. */}
      <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-[var(--faixa)] px-4 py-4 ring-1 ring-white/15 sm:px-5">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight !text-white sm:text-2xl">Respostas rápidas</h1>
          <p className="mt-1 max-w-2xl text-sm !text-white/80">
            Textos salvos para responder mais rápido. Pessoal fica só com você. Compartilhado fica com a equipe.
          </p>
        </div>
        <AjudaDaTela
          tom="faixa"
          testid="ajuda-respostas"
          titulo="Como usar uma resposta pronta"
          texto="O texto salvo entra na conversa quando você digita / na caixa, ou abre Respostas rápidas ao escrever."
          passos={[
            "Nova resposta pede um nome curto e o texto.",
            "Pessoal só você vê. Compartilhado a equipe usa — quem compartilha é gerente ou administrador.",
            "Na conversa, / abre a lista. Escolher cola o texto no campo, e você ainda pode editar antes de enviar.",
          ]}
          capitulo="respostas"
        />
      </header>
      <TemplatesClient canShare={canShare} currentUserId={user.id} />
    </div>
  );
}
