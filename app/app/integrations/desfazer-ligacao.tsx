"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function DesfazerLigacao() {
  const qc = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [pendente, setPendente] = useState(false);

  const desfazer = async () => {
    setPendente(true);
    try {
      const res = await fetch("/api/v1/integrations/moope", { method: "DELETE" });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok || json.error?.message) {
        throw new Error(json.error?.message || "Não desfez a ligação.");
      }
      qc.setQueryData(["moope-connection"], null);
      setAberto(false);
      toast.success("Ligação desfeita. O Facejus não lê mais esta empresa.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não desfez a ligação.");
    } finally {
      setPendente(false);
    }
  };

  return (
    <article className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4" data-testid="desfazer-ligacao">
      <h2 className="text-base font-medium">Desfazer integração</h2>
      <p className="mt-2 text-sm leading-relaxed">
        Use isto se a ligação foi feita na empresa errada. O Facejus deixa de ver o funil, a agenda
        e as conversas daqui. O WhatsApp, os contatos e o funil continuam nesta empresa.
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Para ligar o escritório certo, saia desta conta, entre com o e-mail do escritório e repita
        o ligar a partir do Facejus, com esse mesmo e-mail dos dois lados.
      </p>
      <Button
        type="button"
        variant="destructive"
        className="mt-3 min-h-11"
        data-testid="desfazer-ligacao-abrir"
        onClick={() => setAberto(true)}
      >
        Desfazer integração
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Desfazer a ligação com o Facejus?</DialogTitle>
            <DialogDescription className="text-base leading-relaxed text-foreground">
              O acesso que o Facejus ganhou nesta empresa deixa de valer na hora. Dá para ligar de
              novo, a partir do Facejus, entrando na empresa certa.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button type="button" variant="outline" className="min-h-11">
                Cancelar
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              disabled={pendente}
              data-testid="desfazer-ligacao-confirmar"
              onClick={() => void desfazer()}
            >
              Desfazer agora
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}
