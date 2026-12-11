"use client";

import { useState } from "react";

import { LinkDoManual } from "@/components/manual/LinkDoManual";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Question } from "@/lib/ui/icons";

/**
 * O (?) da tela. O texto fica no diálogo, com Fechar, para quem nunca viu um CRM.
 * `faixa` senta numa faixa de cor fixa (marinho + letra branca): o botão é branco
 * com letra marinho, nos dois temas. `superficie` segue o fundo da página.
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
  const [aberto, setAberto] = useState(false);
  const noFaixa = tom === "faixa";

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={`Ajuda: ${titulo}`}
        data-testid={testid}
        className={
          noFaixa
            ? "inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold !text-[#0b1f3a]"
            : "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-sm font-semibold text-[var(--color-text)]"
        }
      >
        <Question size={18} weight="bold" aria-hidden />
        Ajuda
      </button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[85vh] overflow-y-auto bg-[var(--color-surface)] text-[var(--color-text)]">
          <DialogHeader>
            <DialogTitle className="text-lg text-[var(--color-text)]">{titulo}</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-[var(--color-text-muted)]">
              {texto}
            </DialogDescription>
          </DialogHeader>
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
          {capitulo ? (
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
    </>
  );
}
