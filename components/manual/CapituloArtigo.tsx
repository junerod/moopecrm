import Link from "next/link";

import { AppIcon } from "@/components/ds/AppIcon";
import { Button } from "@/components/ui/button";
import { ESTILO_DO_TOM, type TomDs } from "@/lib/design-system/tones";
import { CAPITULOS, type Bloco, type Capitulo } from "@/lib/manual/conteudo";
import { visualDoCapitulo } from "@/lib/manual/visual";
import { ArrowRight } from "@/lib/ui/icons";

const TONS_CARD: TomDs[] = ["blue", "teal", "violet", "amber", "green", "indigo", "cyan"];

function BlocoView({ bloco }: { bloco: Bloco }) {
  switch (bloco.tipo) {
    case "p":
      return <p className="text-[15px] leading-7 text-[var(--color-text)]">{bloco.texto}</p>;
    case "aviso":
      return (
        <p className="rounded-2xl border border-[var(--color-warning)]/35 bg-[var(--color-warning-bg)] px-4 py-3 text-[15px] leading-6 text-[var(--color-warning-fg)]">
          {bloco.texto}
        </p>
      );
    case "passos":
      return (
        <ol className="space-y-2.5">
          {bloco.itens.map((item, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-6 text-[var(--color-text)]">
              <span
                aria-hidden
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold !text-white"
                style={{ background: "#1677ff" }}
              >
                {i + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      );
    case "lista":
      return (
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-6 text-[var(--color-text)]">
          {bloco.itens.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case "tabela":
      return (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-[var(--color-border)]">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead className="bg-[var(--color-surface-elevated)] text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">{bloco.cabecalho[0]}</th>
                <th className="px-4 py-2.5 font-medium">{bloco.cabecalho[1]}</th>
              </tr>
            </thead>
            <tbody>
              {bloco.linhas.map((linha, i) => (
                <tr key={i} className="border-t border-[var(--color-border)]">
                  <td className="px-4 py-2.5 align-top font-medium">{linha[0]}</td>
                  <td className="px-4 py-2.5 align-top text-[var(--color-text-muted)]">{linha[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "cards":
      return (
        <ul className="grid gap-3 sm:grid-cols-3">
          {bloco.itens.map((item, i) => {
            const tom = TONS_CARD[i % TONS_CARD.length]!;
            const cor = ESTILO_DO_TOM[tom];
            return (
              <li
                key={item.titulo}
                className="rounded-2xl p-4 ring-1 ring-[var(--color-border)]"
                style={{ background: cor.bg }}
              >
                <p className="text-sm font-semibold tracking-tight" style={{ color: cor.fg }}>
                  {item.titulo}
                </p>
                <p className="mt-1 text-sm leading-5 text-[var(--color-text)]">{item.texto}</p>
              </li>
            );
          })}
        </ul>
      );
    case "atalho":
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--color-surface-elevated)] px-4 py-3 ring-1 ring-[var(--color-border)]">
          <p className="text-sm text-[var(--color-text)]">{bloco.titulo}</p>
          <Button asChild size="sm">
            <Link href={bloco.href}>
              {bloco.cta}
              <ArrowRight size={14} className="ml-1" aria-hidden />
            </Link>
          </Button>
        </div>
      );
  }
}

export function CapituloArtigo({ capitulo }: { capitulo: Capitulo }) {
  const visual = visualDoCapitulo(capitulo.id);
  const cor = ESTILO_DO_TOM[visual.tom];
  return (
    <article
      id={capitulo.id}
      data-testid={`capitulo-${capitulo.id}`}
      className="scroll-mt-8 overflow-hidden rounded-3xl bg-[var(--color-surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--color-border)]"
    >
      <div className="h-1.5" style={{ background: cor.fg }} />
      <div className="px-5 py-6 sm:px-8">
        <div className="flex items-start gap-3">
          <AppIcon icon={visual.icone} tone={visual.tom} size="lg" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em]" style={{ color: cor.fg }}>
              {visual.grupo} · {capitulo.numero} de {CAPITULOS.length}
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">{capitulo.titulo}</h1>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">{capitulo.resumo}</p>
          </div>
        </div>
        <div className="mt-5 space-y-4">
          {capitulo.blocos.map((bloco, i) => (
            <BlocoView key={i} bloco={bloco} />
          ))}
        </div>
      </div>
    </article>
  );
}
