import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import Link from "next/link";

import { MoopeConnectionClient } from "./_client";

export const dynamic = "force-dynamic";

export default function MoopeIntegrationPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <PageHeader
        faixa
        ajuda={<AjudaPadrao id="moope" />}
        titulo="Integração MOOPE"
        descricao="A locadora: cadastro, oferta e o que a operação já sabe. Não emite boleto daqui."
      />
      <p className="text-sm text-[var(--color-text-muted)]">
        Cada empresa liga uma plataforma. FaceJus é o escritório:{" "}
        <Link href="/app/integrations/facejus" className="underline">
          Integração FaceJus
        </Link>
        . As duas não dividem a mesma empresa.
      </p>
      <MoopeConnectionClient />
    </div>
  );
}
