import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import Link from "next/link";

import { CAMINHO_DO_ESCRITORIO } from "@/lib/ajuda/escritorio";

import { FacejusConnectionClient } from "./_client";

export const dynamic = "force-dynamic";

export default function FacejusIntegrationPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="facejus" />}
        titulo="Integração FaceJus"
        descricao="O escritório: cliente, processo e funil. A ligação começa no FaceJus, no botão Ligar o CRM."
      />
      <p className="text-sm text-[var(--color-text-muted)]">
        O mapa do que viaja está na{" "}
        <Link href={CAMINHO_DO_ESCRITORIO} className="underline">
          página pública
        </Link>
        .
      </p>
      <FacejusConnectionClient />
    </div>
  );
}
