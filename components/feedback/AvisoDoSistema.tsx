"use client";

import type { ReactNode } from "react";
import { toast, useSonner, type ToastT } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const TOM: Record<string, { fundo: string; titulo: string }> = {
  success: { fundo: "#0f766e", titulo: "Pronto" },
  error: { fundo: "#9f1239", titulo: "Não deu certo" },
  warning: { fundo: "#b45309", titulo: "Atenção" },
  info: { fundo: "#1677ff", titulo: "Aviso" },
  loading: { fundo: "#0b1f3a", titulo: "Um momento" },
};

function texto(valor: ToastT["title"]): ReactNode {
  if (typeof valor === "function") return valor();
  return valor ?? null;
}

function ehAcao(
  valor: ToastT["action"],
): valor is { label: ReactNode; onClick: (evento: React.MouseEvent<HTMLButtonElement>) => void } {
  return Boolean(valor && typeof valor === "object" && "label" in valor && "onClick" in valor);
}

/**
 * O recado do sistema abre no centro, com cor e um botão.
 * O canto da tela não avisa mais: quem chama `toast` cai aqui.
 */
export function AvisoDoSistema() {
  const { toasts } = useSonner();
  const atual = toasts.find((item) => !item.delete);
  const tom: { fundo: string; titulo: string } =
    (atual?.type ? TOM[atual.type] : undefined) ?? { fundo: "#1677ff", titulo: "Aviso" };

  return (
    <Dialog
      open={Boolean(atual)}
      onOpenChange={(aberto) => {
        if (!aberto && atual) toast.dismiss(atual.id);
      }}
    >
      <DialogContent
        data-sonner-toast=""
        data-testid="aviso-do-sistema"
        semFechar
        className="gap-0 overflow-hidden p-0 sm:max-w-md sm:rounded-2xl"
      >
        {atual ? (
          <>
            <div className="px-6 py-4 text-white" style={{ background: tom.fundo }}>
              <DialogHeader>
                <DialogTitle className="text-lg text-white">{tom.titulo}</DialogTitle>
              </DialogHeader>
            </div>
            <div className="space-y-2 px-6 py-5">
              <div className="text-base font-medium text-[#0b1f3a]">{texto(atual.title)}</div>
              {atual.description ? (
                <DialogDescription className="text-sm text-[#5b6b7c]">
                  {texto(atual.description)}
                </DialogDescription>
              ) : (
                <DialogDescription className="sr-only">{tom.titulo}</DialogDescription>
              )}
            </div>
            <DialogFooter className="gap-2 px-6 pb-5 sm:justify-end">
              {ehAcao(atual.cancel) ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={(evento) => {
                    if (ehAcao(atual.cancel)) atual.cancel.onClick(evento);
                    toast.dismiss(atual.id);
                  }}
                >
                  {atual.cancel.label}
                </Button>
              ) : null}
              {ehAcao(atual.action) ? (
                <Button
                  type="button"
                  onClick={(evento) => {
                    if (ehAcao(atual.action)) atual.action.onClick(evento);
                    toast.dismiss(atual.id);
                  }}
                >
                  {atual.action.label}
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={() => toast.dismiss(atual.id)}>
                Fechar
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
