import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { PageHeader } from "@/components/ds/PageHeader";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { redirect } from "next/navigation";

import { NovaCampanhaClient } from "./_client";

export const dynamic = "force-dynamic";

export default async function NovaCampanhaPage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  const podeEnviar = !!org && ROLE_RANK[org.role] >= ROLE_RANK.manager;
  if (!podeEnviar) redirect("/app/campanhas");

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-6">
      <PageHeader
        faixa
        ajuda={
          <AjudaDaTela
            tom="faixa"
            testid="campanha-ajuda-wizard"
            titulo="Seis passos, nesta ordem"
            texto="Motivo, público, texto, por onde envia, quando, e a revisão. Celular conectado só fala com quem já conversou. Número com modelo aprovado avisa quem nunca falou, e o WhatsApp recebe o modelo. Instagram não entra nesta fila: o post fica na tela Instagram."
            passos={[
              "Escolha o motivo. Ele só sugere o texto.",
              "Marque o público. O número de pessoas aparece antes de seguir.",
              "No canal, escolha o número. Sem modelo aprovado, a campanha não abre conversa fria.",
            ]}
            capitulo="campanha-nova"
          />
        }
        titulo="Campanha no WhatsApp"
        descricao="Seis passos. O texto que a pessoa vai ler aparece antes de enviar."
      />
      <NovaCampanhaClient />
    </div>
  );
}
