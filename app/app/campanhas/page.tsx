import Link from "next/link";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { PageHeader } from "@/components/ds/PageHeader";
import { Button } from "@/components/ui/button";
import { sessaoOperaModulo } from "@/lib/auth/abrir-tela";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { InstagramLogo, Plus } from "@/lib/ui/icons";

import { CampanhasClient } from "./_client";

export const dynamic = "force-dynamic";

export default async function CampanhasPage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  const podeEnviar = await sessaoOperaModulo("campanhas", "manager");
  const podeInstagram = !!user.is_platform_admin || (!!org && ROLE_RANK[org.role] >= ROLE_RANK.admin);

  return (
    <div className="flex h-full flex-col gap-6 bg-[var(--color-bg)] p-6">
      <PageHeader
        faixa
        ajuda={
          <AjudaDaTela
            tom="faixa"
            testid="ajuda-campanhas"
            titulo="Como funciona uma campanha"
            texto="WhatsApp avisa uma lista de pessoas. Instagram publica um post na conta — Direct em massa não existe. O cartão colorido filtra o que está no ar, o que ainda prepara e o que já encerrou."
            passos={[
              "Campanha no WhatsApp abre o passo a passo: motivo, público, texto, número e hora.",
              "Post no Instagram abre a conta conectada. O texto fica guardado até você publicar.",
              "Clique na campanha para ver quem recebeu, quem respondeu e quem ficou de fora.",
            ]}
            capitulo="campanhas"
          />
        }
        titulo="Campanhas"
        descricao="A lista é o trabalho. WhatsApp avisa pessoas. Instagram publica um post."
        acoes={
          <div className="flex flex-wrap gap-2">
            {podeInstagram ? (
              <Button
                asChild
                variant="outline"
                className="!bg-white !text-[#0b1f3a]"
                data-testid="campanha-ir-instagram"
              >
                <Link href="/app/instagram">
                  <InstagramLogo />
                  Post no Instagram
                </Link>
              </Button>
            ) : null}
            {podeEnviar ? (
              <Button asChild data-testid="campanha-nova">
                <Link href="/app/campanhas/nova">
                  <Plus />
                  Campanha no WhatsApp
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <CampanhasClient podeEnviar={podeEnviar} />
    </div>
  );
}
