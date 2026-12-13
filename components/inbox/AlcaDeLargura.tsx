"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";

import {
  lerLargura,
  limitarLargura,
  type LimitesDeLargura,
} from "@/lib/inbox/largura-das-colunas";
import { cn } from "@/lib/utils";

const ouvintes = new Set<() => void>();

function avisar() {
  for (const ouvir of ouvintes) ouvir();
}

function assinarLargura(ouvir: () => void) {
  ouvintes.add(ouvir);
  return () => {
    ouvintes.delete(ouvir);
  };
}

/**
 * A medida gravada neste navegador. No servidor e na hidratação vale o
 * padrão, para a primeira pintura não divergir. Depois lê o que a pessoa
 * arrastou.
 */
export function useLarguraSalva(chave: string, limites: LimitesDeLargura) {
  const px = useSyncExternalStore(
    assinarLargura,
    () => {
      try {
        return lerLargura(window.localStorage.getItem(chave), limites);
      } catch {
        return limites.padrao;
      }
    },
    () => limites.padrao,
  );
  const definir = useCallback(
    (n: number) => {
      const c = limitarLargura(n, limites);
      try {
        window.localStorage.setItem(chave, String(c));
      } catch {
        /* a medida vale nesta visita */
      }
      avisar();
    },
    [chave, limites],
  );
  return [px, definir] as const;
}

/**
 * A borda que a pessoa arrasta. À direita, alarga a lista. À esquerda,
 * alarga a ficha. Duplo clique devolve a medida de fábrica.
 */
export function AlcaDeLargura({
  lado,
  valor,
  limites,
  rotulo,
  onChange,
  className,
}: {
  lado: "lista" | "ficha";
  valor: number;
  limites: LimitesDeLargura;
  rotulo: string;
  onChange: (px: number) => void;
  className?: string;
}) {
  const arraste = useRef<{ x: number; largura: number } | null>(null);

  function aplicar(n: number) {
    onChange(limitarLargura(n, limites));
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={rotulo}
      aria-valuemin={limites.min}
      aria-valuemax={limites.max}
      aria-valuenow={valor}
      tabIndex={0}
      title="Arraste para ajustar. Duplo clique volta ao padrão."
      className={cn(
        "absolute top-0 z-20 h-full w-3 cursor-col-resize touch-none",
        "before:absolute before:inset-y-0 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-[var(--color-border)]",
        "hover:before:w-0.5 hover:before:bg-[var(--color-text)]/40",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-text)]/30",
        className,
      )}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        arraste.current = { x: e.clientX, largura: valor };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const a = arraste.current;
        if (!a) return;
        const delta = e.clientX - a.x;
        aplicar(lado === "ficha" ? a.largura - delta : a.largura + delta);
      }}
      onPointerUp={() => {
        arraste.current = null;
      }}
      onPointerCancel={() => {
        arraste.current = null;
      }}
      onDoubleClick={() => aplicar(limites.padrao)}
      onKeyDown={(e) => {
        const passo = e.shiftKey ? 48 : 16;
        if (e.key === "ArrowRight") aplicar(valor + (lado === "ficha" ? -passo : passo));
        else if (e.key === "ArrowLeft") aplicar(valor + (lado === "ficha" ? passo : -passo));
        else if (e.key === "Home") aplicar(limites.min);
        else if (e.key === "End") aplicar(limites.max);
        else return;
        e.preventDefault();
      }}
    />
  );
}
