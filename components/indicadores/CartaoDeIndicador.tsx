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
  amber: "bg-[#b45309]",
  sky: "bg-[#1677ff]",
  rose: "bg-[#9f1239]",
  emerald: "bg-[#0f766e]",
  violet: "bg-[#5b21b6]",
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
    <div className={cn("rounded-2xl p-4 !text-white shadow-md", TOM[tom])}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug !text-white/90">{rotulo}</p>
        <button
          type="button"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold !text-[#0b1f3a]"
          aria-label={`O que é ${rotulo}`}
          onClick={() => setAberto(true)}
        >
          ?
        </button>
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums leading-none !text-white">{valor}</p>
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
