import type { ReactNode } from "react";
import Link from "next/link";

import { AjudaPadrao, type IdDaAjuda } from "@/components/ajuda/AjudaPadrao";
import { PageHeader } from "@/components/ds/PageHeader";
import { CaretLeft } from "@/lib/ui/icons";

export function CascaDoAtendimento({
  titulo,
  descricao,
  ajuda,
  faz,
  naoFaz,
  children,
}: {
  titulo: string;
  descricao: string;
  ajuda: IdDaAjuda;
  faz: string;
  naoFaz: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <Link
        href="/app/settings/atendimento"
        data-testid="voltar-atendimento"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <CaretLeft size={16} aria-hidden />
        Voltar para Atendimento
      </Link>

      <PageHeader faixa ajuda={<AjudaPadrao id={ajuda} />} titulo={titulo} descricao={descricao} />

      <div className="grid max-w-3xl gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/70 p-4 dark:bg-emerald-950/20">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-200">
            O que esta tela faz
          </p>
          <p className="mt-1 text-sm leading-relaxed">{faz}</p>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            O que ela não mexe
          </p>
          <p className="mt-1 text-sm leading-relaxed">{naoFaz}</p>
        </div>
      </div>

      {children}
    </div>
  );
}
