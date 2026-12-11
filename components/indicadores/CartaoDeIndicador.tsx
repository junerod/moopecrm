"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const TOM = {
  amber: "border-amber-500/40 bg-amber-500/10",
  sky: "border-sky-500/40 bg-sky-500/10",
  rose: "border-rose-500/40 bg-rose-500/10",
  emerald: "border-emerald-500/40 bg-emerald-500/10",
  violet: "border-violet-500/40 bg-violet-500/10",
} as const;

export function CartaoDeIndicador({
  rotulo,
  valor,
  ajuda,
  tom,
}: {
  rotulo: string;
  valor: string | number;
  ajuda: string;
  tom: keyof typeof TOM;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className={cn("rounded-xl border p-3 sm:p-4", TOM[tom])}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs leading-snug text-muted-foreground">{rotulo}</p>
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background text-sm font-semibold"
          aria-label={`O que é ${rotulo}`}
          onClick={() => setAberto(true)}
        >
          ?
        </button>
      </div>
      <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight sm:text-2xl">{valor}</p>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent semFechar className="w-[calc(100%-1.5rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>{rotulo}</DialogTitle>
            <DialogDescription className="text-base leading-relaxed text-foreground">
              {ajuda}
            </DialogDescription>
          </DialogHeader>
          <DialogClose asChild>
            <Button type="button" className="min-h-11 w-full sm:w-auto sm:self-end">
              Fechar
            </Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}
