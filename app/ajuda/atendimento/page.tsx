import type { Metadata } from "next";
import Link from "next/link";

import {
  CAMINHO_DA_AJUDA_PUBLICA,
  PDF_DA_AJUDA_PUBLICA,
  ROTULO_DA_AJUDA_PUBLICA,
  SECOES_DA_AJUDA,
  TELAS_DA_AJUDA,
  VISUAL_DA_SECAO,
} from "@/lib/ajuda/atendimento";

export const metadata: Metadata = {
  title: ROTULO_DA_AJUDA_PUBLICA,
  description:
    "Ajuda do atendimento: quem recebe a conversa, como a IA atende, o próximo passo no card e como recomeçar a caixa.",
  alternates: { canonical: CAMINHO_DA_AJUDA_PUBLICA },
};

export default function AjudaPublicaDoAtendimentoPage() {
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-[#172033]" data-testid="ajuda-publica-atendimento-pagina">
      <header className="bg-[#1e3a5f] text-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
          <p className="text-sm font-semibold tracking-wide">Ajuda · atendimento</p>
          <div className="flex gap-2">
            <Link href="/comercial" className="rounded-full border border-white/30 px-3 py-1.5 text-xs font-medium">
              Página comercial
            </Link>
            <a
              href={PDF_DA_AJUDA_PUBLICA}
              className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1e3a5f]"
            >
              Baixar PDF
            </a>
          </div>
        </div>
        <div className="mx-auto w-full max-w-5xl px-5 pb-12 pt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">
            Para quem opera no dia a dia
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
            {ROTULO_DA_AJUDA_PUBLICA}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/80">
            A área de atendimento tem uma entrada e várias portas. Cada porta abre uma tela.
            Esta página explica o que cada uma faz, com as telas do sistema.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {SECOES_DA_AJUDA.filter((s) => s.id !== "entrada").map((secao) => {
              const visual = VISUAL_DA_SECAO[secao.id]!;
              return (
                <a
                  key={secao.id}
                  href={`#${secao.id}`}
                  className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15"
                >
                  <span
                    className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: visual.cor }}
                  >
                    {visual.icone}
                  </span>
                  <span className="text-sm font-semibold">{secao.titulo}</span>
                </a>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-10">
        {SECOES_DA_AJUDA.map((secao) => {
          const visual = VISUAL_DA_SECAO[secao.id]!;
          return (
            <section
              key={secao.id}
              id={secao.id}
              className="overflow-hidden rounded-2xl border border-[#d7e0ea] bg-white shadow-sm"
            >
              <div className="flex items-center gap-3 px-6 py-4" style={{ backgroundColor: visual.fundo }}>
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: visual.cor }}
                >
                  {visual.icone}
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: visual.cor }}>
                    {visual.icone === "?" ? "Ajuda" : `Passo ${visual.icone}`}
                  </p>
                  <h2 className="text-2xl font-semibold">{secao.titulo}</h2>
                </div>
              </div>
              <div className="px-6 py-5">
                <p className="text-base leading-relaxed text-[#3d4a5c]">{secao.resumo}</p>
                <ol className="mt-4 space-y-2">
                  {secao.passos.map((passo, i) => (
                    <li key={passo} className="flex gap-3 text-sm leading-relaxed">
                      <span
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: visual.cor }}
                      >
                        {i + 1}
                      </span>
                      <span>{passo}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          );
        })}

        <section>
          <h2 className="text-2xl font-semibold">As telas</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#3d4a5c]">
            Cada figura é a tela de verdade. O ponto de interrogação ao lado do título abre a
            ajuda curta daquela área.
          </p>
          <div className="mt-6 grid gap-6">
            {TELAS_DA_AJUDA.map((tela) => (
              <figure key={tela.arquivo} className="overflow-hidden rounded-2xl border border-[#d7e0ea] bg-white">
                <figcaption
                  className="px-4 py-3 text-sm font-semibold text-white"
                  style={{ backgroundColor: tela.cor }}
                >
                  {tela.titulo}
                </figcaption>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/ajuda/atendimento/${tela.arquivo}`}
                  alt={tela.titulo}
                  className="w-full bg-[#eef3f8]"
                />
              </figure>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
