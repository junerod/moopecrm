import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function PageHeader({
  icon,
  titulo,
  descricao,
  acoes,
  ajuda,
  faixa = false,
  className,
}: {
  icon?: ReactNode;
  titulo: string;
  descricao?: string;
  acoes?: ReactNode;
  /** ? e livro, colados no título. Não vão para a coluna de ações. */
  ajuda?: ReactNode;
  /** Faixa marinho. O ícone grande sai: em fundo fixo ele não acompanha o tema. */
  faixa?: boolean;
  className?: string;
}) {
  if (faixa) {
    return (
      <header
        data-faixa=""
        className={cn(
          "flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-[var(--faixa)] px-4 py-4 ring-1 ring-white/15 sm:px-5",
          className,
        )}
      >
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold leading-tight tracking-tight !text-white sm:text-2xl">
            <span>{titulo}</span>
            {ajuda}
          </h1>
          {descricao ? (
            <p className="mt-1 max-w-2xl text-sm leading-snug !text-white/80">{descricao}</p>
          ) : null}
        </div>
        {acoes ? (
          <div data-faixa-acoes="" className="flex shrink-0 flex-wrap items-center gap-2">
            {acoes}
          </div>
        ) : null}
      </header>
    );
  }

  return (
    <header
      className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold leading-tight tracking-tight text-[var(--color-text)] md:text-2xl">
            <span>{titulo}</span>
            {ajuda}
          </h1>
          {descricao ? (
            <p className="mt-0.5 text-[13px] leading-snug text-[var(--color-text-muted)] md:text-sm">{descricao}</p>
          ) : null}
        </div>
      </div>
      {acoes ? <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div> : null}
    </header>
  );
}
