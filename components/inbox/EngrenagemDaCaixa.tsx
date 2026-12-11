"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { RecomecarFila } from "@/components/inbox/RecomecarFila";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Gear } from "@/lib/ui/icons";
import { hrefComAjuda } from "@/lib/manual/porta";

/**
 * A porta dos cuidados da caixa, no lugar do botão permanente de apagar.
 * Zerar e limpar já existiam em Configurações. Aqui eles ficam à mão de quem
 * está na lista, e a ação sem volta deixa de sentar ao lado de Nova conversa.
 */
export function EngrenagemDaCaixa({ onLimpou }: { onLimpou?: () => void }) {
  const [aberto, setAberto] = useState(false);
  const pathname = usePathname();
  const search = useSearchParams();
  const ajuda = hrefComAjuda(pathname, search.toString(), "mensagens");

  return (
    <Sheet open={aberto} onOpenChange={setAberto}>
      <button
        type="button"
        data-testid="engrenagem-da-caixa"
        aria-label="Cuidados da caixa"
        title="Cuidados da caixa"
        className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] px-2 ring-1 ring-[var(--color-border)] hover:bg-[var(--color-bg)]"
        onClick={() => setAberto(true)}
      >
        <Gear size={16} aria-hidden />
      </button>
      <SheetContent
        side="right"
        className="flex w-[min(28rem,92vw)] max-w-none flex-col gap-0 overflow-hidden p-0"
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 pt-6">
          <SheetTitle className="pr-8">Cuidados da caixa</SheetTitle>
          <p className="mt-2 text-sm text-muted-foreground">
            Só o administrador. Zerar guarda o histórico em Fechadas. Limpar apaga as conversas e
            pede a palavra LIMPAR. Contatos e cards do funil ficam nos dois casos.
          </p>
          <div className="mt-6">
            <RecomecarFila onLimpou={onLimpou} />
          </div>
          <div className="mt-6 space-y-3 border-t border-border pt-4 text-sm">
            <p>
              <Link
                href="/app/settings/atendimento"
                data-testid="engrenagem-distribuicao"
                className="font-medium text-[var(--color-accent)] underline-offset-4 hover:underline"
              >
                Distribuição de atendimento
              </Link>
              <span className="mt-0.5 block text-muted-foreground">
                Quem recebe cada cliente novo. Não apaga conversa.
              </span>
            </p>
            <p>
              <Link
                href={ajuda}
                data-testid="engrenagem-ajuda"
                className="font-medium text-[var(--color-accent)] underline-offset-4 hover:underline"
                onClick={() => setAberto(false)}
              >
                Ler o passo a passo
              </Link>
              <span className="mt-0.5 block text-muted-foreground">
                O guia desta tela explica quando zerar e quando limpar.
              </span>
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
