"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import { CONCESSOES, ROTULO_DA_CONCESSAO, SO_O_ADMIN, type Concessao } from "@/lib/auth/concessoes";

interface Props {
  userId: string | null;
  nome: string;
  onClose: () => void;
}

export function ConcessoesDoMembroDialog({ userId, nome, onClose }: Props) {
  const [marcadas, setMarcadas] = useState<Concessao[]>([]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let vivo = true;
    void apiClient
      .get<{ data: { capabilities: Concessao[] } }>(`/api/v1/team/${userId}/concessoes`)
      .then((res) => {
        if (vivo) setMarcadas(res.data.capabilities);
      })
      .catch((err) => showApiError(err));
    return () => {
      vivo = false;
    };
  }, [userId]);

  async function salvar() {
    if (!userId) return;
    setPending(true);
    try {
      await apiClient.patch(`/api/v1/team/${userId}/concessoes`, { capabilities: marcadas });
      toast.success("Permissões gravadas. O que o papel já fazia continua.");
      onClose();
    } catch (err) {
      showApiError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={!!userId} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>O que {nome} pode gravar</DialogTitle>
          <DialogDescription>
            Isto soma poder. Não tira o que o papel já faz. Credencial de IA continua só com o admin da empresa.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {CONCESSOES.map((chave) => (
            <label key={chave} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={marcadas.includes(chave)}
                onChange={(e) =>
                  setMarcadas((atual) =>
                    e.target.checked ? [...atual, chave] : atual.filter((item) => item !== chave),
                  )
                }
              />
              <span>
                <span className="font-medium">{ROTULO_DA_CONCESSAO[chave].titulo}</span>
                <span className="mt-0.5 block text-muted-foreground">
                  {ROTULO_DA_CONCESSAO[chave].detalhe}
                </span>
              </span>
            </label>
          ))}
        </div>
        <ul className="space-y-1 text-xs text-muted-foreground">
          {SO_O_ADMIN.map((item) => (
            <li key={item.titulo}>
              {item.titulo} fica com o admin. {item.detalhe}
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="button" onClick={() => void salvar()} disabled={pending}>
            {pending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
