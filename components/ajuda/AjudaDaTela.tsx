"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { CapituloArtigo } from "@/components/manual/CapituloArtigo";
import { LinkDoManual } from "@/components/manual/LinkDoManual";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { capituloPorId } from "@/lib/manual/conteudo";
import { BookOpen, Question } from "@/lib/ui/icons";

/**
 * Os dois ícones ao lado do título, no tamanho do "Condutores":
 * ? abre a ajuda rápida (passos curtos, popup colorido).
 * O livro abre o manual completo daquela tela.
 * `faixa` senta em fundo marinho: disco branco, ícone marinho.
 */
export function AjudaDaTela({
  titulo,
  texto,
  passos,
  capitulo,
  testid = "ajuda-da-tela",
  tom = "superficie",
}: {
  titulo: string;
  texto: string;
  passos: readonly string[];
  capitulo?: string;
  testid?: string;
  tom?: "superficie" | "faixa";
}) {
  const pathname = usePathname() ?? "";
  const [aberto, setAberto] = useState(false);
  const [livroAberto, setLivroAberto] = useState(false);
  const noFaixa = tom === "faixa";
  const noAplicativo = !pathname.startsWith("/app/");
  const capituloDaTela = capitulo ? capituloPorId(capitulo) : undefined;
  const disco = noFaixa
    ? "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white !text-[#0b1f3a] shadow-sm"
    : "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text)]";

  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={`Ajuda: ${titulo}`}
        data-testid={testid}
        className={disco}
      >
        <Question size={16} weight="bold" aria-hidden />
      </button>
      {capitulo && noAplicativo ? (
        <button
          type="button"
          className={disco}
          data-testid={`${testid}-manual`}
          aria-label={`Manual completo: ${titulo}`}
          onClick={() => setLivroAberto(true)}
        >
          <BookOpen size={16} weight="bold" aria-hidden />
        </button>
      ) : capitulo ? (
        <LinkDoManual
          capitulo={capitulo}
          className={disco}
          testid={`${testid}-manual`}
        >
          <BookOpen size={16} weight="bold" aria-hidden />
          <span className="sr-only">Manual completo: {titulo}</span>
        </LinkDoManual>
      ) : (
        <Link href="/app/manual" className={disco} data-testid={`${testid}-manual`}>
          <BookOpen size={16} weight="bold" aria-hidden />
          <span className="sr-only">Manual completo: {titulo}</span>
        </Link>
      )}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <div className="-mx-6 -mt-6 rounded-t-lg bg-[#1677ff] px-6 py-4">
            <DialogHeader>
              <DialogTitle className="text-lg !text-white">{titulo}</DialogTitle>
              <DialogDescription className="text-sm leading-relaxed !text-white/90">
                {texto}
              </DialogDescription>
            </DialogHeader>
          </div>
          <ol className="space-y-3">
            {passos.map((passo, i) => (
              <li key={passo} className="flex gap-3 text-sm leading-6 text-[var(--color-text)]">
                <span
                  aria-hidden
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1677ff] text-sm font-semibold !text-white"
                >
                  {i + 1}
                </span>
                <span>{passo}</span>
              </li>
            ))}
          </ol>
          {capitulo && noAplicativo ? (
            <p>
              <button
                type="button"
                className="text-sm font-semibold text-[#1677ff] underline-offset-4 hover:underline"
                onClick={() => {
                  setAberto(false);
                  setLivroAberto(true);
                }}
              >
                Abrir o passo a passo completo
              </button>
            </p>
          ) : capitulo ? (
            <p>
              <LinkDoManual
                capitulo={capitulo}
                className="text-sm font-semibold text-[#1677ff] underline-offset-4 hover:underline"
              >
                Abrir o passo a passo completo
              </LinkDoManual>
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
      {noAplicativo ? (
        <Dialog open={livroAberto} onOpenChange={setLivroAberto}>
          <DialogContent className="max-h-[85vh] overflow-y-auto">
            {capituloDaTela ? (
              <CapituloArtigo capitulo={capituloDaTela} />
            ) : (
              <p className="text-sm text-[var(--color-text)]">Este capítulo não está no manual.</p>
            )}
          </DialogContent>
        </Dialog>
      ) : null}
    </span>
  );
}
