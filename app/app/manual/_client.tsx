"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { AjudaPadrao } from "@/components/ajuda/AjudaPadrao";
import { CapituloArtigo } from "@/components/manual/CapituloArtigo";
import { ResultadosDaBusca } from "@/components/manual/ResultadosDaBusca";
import { AppIcon } from "@/components/ds/AppIcon";
import { Input } from "@/components/ui/input";
import { useMarcaDaInstalacao } from "@/lib/branding/contexto";
import { buscarAcertos } from "@/lib/manual/buscar";
import { CAPITULOS, capituloPorId } from "@/lib/manual/conteudo";
import {
  ehCapituloDoManual,
  hrefDoCapitulo,
  telaAntesDoManual,
} from "@/lib/manual/porta";
import { capitulosPorGrupo, visualDoCapitulo } from "@/lib/manual/visual";
import { MagnifyingGlass } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

function CampoDeBusca({
  valor,
  onChange,
  faixa = false,
}: {
  valor: string;
  onChange: (valor: string) => void;
  faixa?: boolean;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">Procurar no manual</span>
      <MagnifyingGlass
        size={16}
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
          faixa ? "!text-[#0b1f3a]" : "text-[var(--color-text-muted)]",
        )}
      />
      <Input
        type="search"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Digite uma palavra: Instagram, agenda, senha, campanha…"
        className={cn("h-11 rounded-xl pl-9", faixa && "!bg-white !text-[#0b1f3a] placeholder:!text-[#0b1f3a]/55")}
        autoComplete="off"
        data-testid="manual-busca"
      />
    </label>
  );
}

/** ⌘K e o menu abrem o índice. Um #antigo vira a página daquele capítulo. */
export function PaginaDoManual() {
  const router = useRouter();

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (ehCapituloDoManual(hash)) router.replace(hrefDoCapitulo(hash));
  }, [router]);

  return (
    <ManualDoOperador
      onVoltar={() => {
        const previa = telaAntesDoManual();
        router.push(previa || "/app/inicio");
      }}
    />
  );
}

export function PaginaDoCapitulo({ id }: { id: string }) {
  const capitulo = capituloPorId(id);
  const [q, setQ] = useState("");
  const acertos = useMemo(() => buscarAcertos(CAPITULOS, q), [q]);
  const buscando = q.trim().length > 0;
  if (!capitulo) return null;

  return (
    <div className="h-full overflow-y-auto bg-[var(--color-bg)]" data-testid="manual-do-operador">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
        <Link
          href="/app/manual"
          className="text-sm font-medium text-[#1677ff] underline-offset-4 hover:underline"
        >
          Voltar ao índice
        </Link>
        <CampoDeBusca valor={q} onChange={setQ} />
        {buscando ? (
          <ResultadosDaBusca acertos={acertos} consulta={q} />
        ) : (
          <CapituloArtigo capitulo={capitulo} />
        )}
      </div>
    </div>
  );
}

export function ManualDoOperador({
  capituloInicial,
  compacto = false,
  onVoltar,
}: {
  capituloInicial?: string | null;
  compacto?: boolean;
  onVoltar?: () => void;
} = {}) {
  const marca = useMarcaDaInstalacao();
  const [q, setQ] = useState("");
  const [aberto, setAberto] = useState(capituloInicial ?? null);
  const acertos = useMemo(() => buscarAcertos(CAPITULOS, q), [q]);
  const grupos = useMemo(() => capitulosPorGrupo(), []);
  const buscando = q.trim().length > 0;
  const capituloAberto = aberto ? capituloPorId(aberto) : undefined;

  function escolher(id: string) {
    setQ("");
    setAberto(id);
  }

  if (compacto) {
    return (
      <div className="flex flex-col gap-5 px-4 py-5 sm:px-5" data-testid="manual-do-operador">
        <CampoDeBusca valor={q} onChange={setQ} />
        {buscando ? (
          <ResultadosDaBusca acertos={acertos} consulta={q} onEscolher={escolher} />
        ) : capituloAberto ? (
          <CapituloArtigo capitulo={capituloAberto} />
        ) : (
          <p className="text-sm text-[var(--color-text-muted)]">Este capítulo não está no manual.</p>
        )}
        <Link href="/app/manual" className="text-sm font-semibold text-[#1677ff] underline-offset-4 hover:underline">
          Abrir o índice completo
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 bg-[var(--color-bg)]" data-testid="manual-do-operador">
      <aside className="hidden w-72 shrink-0 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-surface)] p-4 lg:block">
        <p className="px-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
          Índice
        </p>
        <nav aria-label="Partes do manual" className="mt-3 space-y-4">
          {grupos.map((g) => (
            <div key={g.grupo}>
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-muted)]">
                {g.grupo}
              </p>
              <div className="space-y-0.5">
                {g.capitulos.map((c) => {
                  const visual = visualDoCapitulo(c.id);
                  return (
                    <Link
                      key={c.id}
                      href={hrefDoCapitulo(c.id)}
                      className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
                    >
                      <AppIcon icon={visual.icone} tone={visual.tom} size="sm" />
                      <span className="min-w-0 truncate">{c.titulo}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 sm:px-8">
          {onVoltar ? (
            <button
              type="button"
              data-testid="manual-voltar"
              onClick={onVoltar}
              className="self-start text-sm font-medium text-[var(--color-text-muted)] underline-offset-4 hover:underline"
            >
              Voltar
            </button>
          ) : null}
          <header className="overflow-hidden rounded-3xl bg-[var(--faixa)] px-6 py-6 sm:px-8">
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight !text-white sm:text-3xl">
              <span>Como usar {marca.name}</span>
              <AjudaPadrao id="manual" />
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 !text-white/80">
              Cada tela tem o seu capítulo. Digite uma palavra e o manual mostra o trecho em que ela aparece.
            </p>
            <div className="mt-4">
              <CampoDeBusca valor={q} onChange={setQ} faixa />
            </div>
          </header>

          {buscando ? (
            <ResultadosDaBusca acertos={acertos} consulta={q} />
          ) : (
            <div className="space-y-8" data-testid="manual-indice">
              {grupos.map((g) => (
                <section key={g.grupo} aria-label={g.grupo} className="space-y-3">
                  <h2 className="text-sm font-semibold tracking-tight">{g.grupo}</h2>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {g.capitulos.map((c) => {
                      const visual = visualDoCapitulo(c.id);
                      return (
                        <li key={c.id}>
                          <Link
                            href={hrefDoCapitulo(c.id)}
                            className={cn(
                              "flex h-full items-start gap-3 rounded-2xl bg-[var(--color-surface)] p-4",
                              "ring-1 ring-[var(--color-border)] transition-shadow hover:shadow-[var(--shadow-sm)]",
                            )}
                          >
                            <AppIcon icon={visual.icone} tone={visual.tom} size="lg" />
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold tracking-tight">{c.titulo}</span>
                              <span className="mt-1 block text-xs leading-5 text-[var(--color-text-muted)]">
                                {c.resumo}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
