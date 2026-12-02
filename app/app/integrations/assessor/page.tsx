import { EXEMPLOS_DE_CONSULTA } from "@/lib/assessor/comando";
import { PuzzlePiece } from "@/lib/ui/icons";

import { AssessorAlertClient } from "./_client";

export const dynamic = "force-dynamic";

export default function AssessorIntegrationPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="flex items-start gap-4">
        <div className="rounded-md border border-border bg-surface p-3">
          <PuzzlePiece size={28} weight="duotone" className="text-muted-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Meu Assessor</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cadastre quem recebe aviso de cliente novo. No Zap, essa pessoa pede o painel:
            “resumo”, “quantos leads novos”, “quantos iniciados”, “fila”.
          </p>
        </div>
      </header>
      <AssessorAlertClient />
      <section className="rounded-md border border-border p-4">
        <h2 className="text-base font-semibold">O que pedir no WhatsApp</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Quem está na lista manda a frase no Meu Assessor. O CRM responde com o número e abre o
          painel. Não inventa crescimento — só o que já está no funil.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {EXEMPLOS_DE_CONSULTA.map((ex) => (
            <li key={ex.fala} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
              <span className="font-medium sm:w-52 shrink-0">“{ex.fala}”</span>
              <span className="text-muted-foreground">{ex.oQueFaz}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
