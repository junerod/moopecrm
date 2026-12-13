"use client";

import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { rascunhoDeLigacao } from "@/lib/inbox/ligacao-perdida-ajuda";

import { AjudaLigacaoPerdida } from "./AjudaLigacaoPerdida";

/**
 * Aviso da conversa que ainda está na aba Ligações.
 * Estar aqui significa que a frase automática não saiu.
 * O botão escreve no campo. Não envia.
 */
export function AvisoLigacaoPerdida({ onColocarNoCampo }: { onColocarNoCampo: (texto: string) => void }) {
  const rascunho = useMemo(() => rascunhoDeLigacao(new Date()), []);

  return (
    <div
      data-testid="aviso-ligacao-perdida"
      className="space-y-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm leading-5 text-[var(--color-text)]">
          Ligação não atendida. A frase automática não saiu nesta. O rascunho abaixo é para você
          colocar no campo. Enviar por aqui pausa o automático até você devolver. Depois espere
          a pessoa responder.
        </p>
        <AjudaLigacaoPerdida />
      </div>
      <p className="text-sm text-[var(--color-text-muted)]" data-testid="rascunho-ligacao">
        {rascunho}
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        data-testid="colocar-rascunho-ligacao"
        onClick={() => onColocarNoCampo(rascunho)}
      >
        Colocar no campo
      </Button>
    </div>
  );
}
