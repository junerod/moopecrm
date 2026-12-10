import Link from "next/link";

import { CAMINHO_DO_ESCRITORIO } from "@/lib/ajuda/escritorio";
import { Scales } from "@/lib/ui/icons";

import { FacejusConnectionClient } from "./_client";

export const dynamic = "force-dynamic";

export default function FacejusIntegrationPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <header className="flex items-start gap-4">
        <div className="rounded-md border border-border bg-surface p-3">
          <Scales size={28} weight="duotone" className="text-muted-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Integração FaceJus</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cada empresa liga uma plataforma. FaceJus é o escritório e a advocacia:
            cliente, processo e funil. MOOPE é a gestão de frotas, na Integração MOOPE.
            O FaceJus manda cliente e processo, lê agenda, funil e quadro, e a
            inteligência do WhatsApp responde etapa, documento e reunião com o que
            já está no cadastro. Contrato e dívida ficam no MOOPE. A ligação começa
            no FaceJus, no botão Ligar o CRM.
            O mapa do que viaja está na{" "}
            <Link href={CAMINHO_DO_ESCRITORIO} className="underline">
              página pública
            </Link>
            .
          </p>
        </div>
      </header>
      <FacejusConnectionClient />
    </div>
  );
}
