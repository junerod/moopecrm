"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface Indicador {
  id: string;
  valor: number;
  rotulo: string;
  ativo: boolean;
  onClick: () => void;
  tom?: "navy" | "teal" | "amber" | "blue";
}

const FUNDO: Record<NonNullable<Indicador["tom"]>, string> = {
  navy: "bg-[var(--faixa)]",
  teal: "bg-[#0f766e]",
  amber: "bg-[#b45309]",
  blue: "bg-[#1677ff]",
};

/** Cartão colorido que também filtra. A faixa rola no celular. */
export function FaixaDeIndicadores({ itens }: { itens: Indicador[] }) {
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1" data-testid="faixa-indicadores">
      {itens.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={item.ativo}
          onClick={item.onClick}
          className={cn(
            "min-w-[160px] flex-1 rounded-2xl px-4 py-4 text-left text-white shadow-md",
            FUNDO[item.tom ?? "navy"],
            item.ativo && "ring-2 ring-white ring-offset-2 ring-offset-[var(--color-bg)]",
          )}
        >
          <span className="block text-3xl font-bold tabular-nums leading-none">{item.valor}</span>
          <span className="mt-2 block text-sm font-medium text-white/85">{item.rotulo}</span>
        </button>
      ))}
    </div>
  );
}

export function ChipFiltro({
  ativo,
  children,
  onClick,
}: {
  ativo: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={cn(
        "h-9 shrink-0 rounded-full px-3.5 text-sm font-medium",
        ativo
          ? "bg-[var(--moope-primary)] text-white"
          : "border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]",
      )}
    >
      {children}
    </button>
  );
}
