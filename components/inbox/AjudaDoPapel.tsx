"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AJUDA_CLIENTE_E_IGNORAR } from "@/lib/crm/papel-e-temperatura";

interface PainelProps {
  aberta: boolean;
  onAberta: (aberta: boolean) => void;
}

export function PainelAjudaDoPapel({ aberta, onAberta }: PainelProps) {
  const ajuda = AJUDA_CLIENTE_E_IGNORAR;
  return (
    <Dialog open={aberta} onOpenChange={onAberta}>
      <DialogContent semFechar className="w-[calc(100%-1.5rem)] max-w-md">
        <DialogHeader>
          <DialogTitle>{ajuda.titulo}</DialogTitle>
          <DialogDescription className="sr-only">
            A diferença entre marcar Cliente e Ignorar.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm leading-relaxed text-foreground">
          <section>
            <h3 className="font-semibold">Cliente</h3>
            <div className="mt-1 space-y-2 text-muted-foreground">
              {ajuda.cliente.map((linha) => (
                <p key={linha}>{linha}</p>
              ))}
            </div>
          </section>
          <section>
            <h3 className="font-semibold">Ignorar</h3>
            <div className="mt-1 space-y-2 text-muted-foreground">
              {ajuda.ignorar.map((linha) => (
                <p key={linha}>{linha}</p>
              ))}
            </div>
          </section>
        </div>
        <Button type="button" className="h-11" onClick={() => onAberta(false)}>
          Fechar
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function BotaoAjudaDoPapel({ onAbrir }: { onAbrir: () => void }) {
  return (
    <button
      type="button"
      aria-label="O que é Cliente e Ignorar"
      data-testid="ajuda-do-papel"
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background text-base font-semibold text-foreground"
      onPointerDown={(evento) => evento.stopPropagation()}
      onClick={(evento) => {
        evento.preventDefault();
        evento.stopPropagation();
        onAbrir();
      }}
    >
      ?
    </button>
  );
}

/** (?) com o texto de Cliente e Ignorar. O painel fica no próprio botão. */
export function AjudaDoPapel() {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <BotaoAjudaDoPapel onAbrir={() => setAberta(true)} />
      <PainelAjudaDoPapel aberta={aberta} onAberta={setAberta} />
    </>
  );
}
