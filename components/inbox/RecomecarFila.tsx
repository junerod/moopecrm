"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { LimparCaixaButton } from "@/components/inbox/LimparCaixaButton";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ApiError } from "@/lib/api/types";
import { apiClient } from "@/lib/api/client";

/**
 * As duas saídas da caixa.
 * Zerar fecha o que ainda está em trabalho e guarda o histórico.
 * Limpar apaga as conversas. As duas pedem confirmação de novo antes de agir.
 */
export function RecomecarFila({ onLimpou }: { onLimpou?: () => void }) {
  const qc = useQueryClient();
  const [encerrando, setEncerrando] = useState(false);
  const [passoFila, setPassoFila] = useState<0 | 1 | 2>(0);

  function fecharFila() {
    if (encerrando) return;
    setPassoFila(0);
  }

  async function encerrarFila() {
    setEncerrando(true);
    try {
      const res = await apiClient.post<{ data: { encerradas: number } }>(
        "/api/v1/conversations/bulk-close",
        {},
        { timeoutMs: 120_000 },
      );
      setPassoFila(0);
      toast.success(
        `${res.data.encerradas} conversas saíram do trabalho. O histórico ficou em Fechadas.`,
      );
      await qc.invalidateQueries({ queryKey: ["conversations"] });
      await qc.invalidateQueries({ queryKey: ["conversation-counts"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Não consegui zerar a fila.");
    } finally {
      setEncerrando(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h3 className="text-sm font-medium">Zerar a fila — mantém o histórico</h3>
        <p className="text-sm text-muted-foreground">
          Fecha a fila sem dono, as suas, as que a IA está atendendo e as resolvidas que ainda
          não foram fechadas. Nada é apagado: o histórico fica em Fechadas. A próxima mensagem
          do cliente devolve a conversa para a fila, sem dono. Acompanhamento já marcado para
          sair continua.
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={encerrando}
          data-testid="encerrar-fila"
          onClick={() => setPassoFila(1)}
        >
          {encerrando ? "Zerando…" : "Zerar a fila"}
        </Button>
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="text-sm font-medium">Limpar a caixa — apaga as conversas</h3>
        <p className="text-sm text-muted-foreground">
          Apaga a fila, as suas, as da IA e as fechadas, com as mensagens. Para recomeçar com um
          número novo, ou quando a caixa encheu de lixo. Contatos e cards do funil ficam. Não tem
          volta.
        </p>
        <LimparCaixaButton onLimpou={onLimpou} />
      </div>

      <AlertDialog open={passoFila > 0} onOpenChange={(aberto) => { if (!aberto) fecharFila(); }}>
        <AlertDialogContent>
          {passoFila === 1 ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Zerar a fila?</AlertDialogTitle>
                <AlertDialogDescription>
                  A fila, as suas, as que a IA está atendendo e as resolvidas ainda abertas saem
                  do trabalho. O histórico fica em Fechadas. Quando o cliente escrever de novo, a
                  conversa volta para a fila, sem dono.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <Button type="button" variant="outline" onClick={fecharFila}>
                  Cancelar
                </Button>
                <Button type="button" data-testid="encerrar-fila-continuar" onClick={() => setPassoFila(2)}>
                  Continuar
                </Button>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirme de novo</AlertDialogTitle>
                <AlertDialogDescription>
                  A fila, as suas e as da IA saem do trabalho agora. O histórico permanece em
                  Fechadas.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <Button type="button" variant="outline" onClick={fecharFila} disabled={encerrando}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  data-testid="encerrar-fila-confirmar"
                  disabled={encerrando}
                  onClick={() => void encerrarFila()}
                >
                  {encerrando ? "Zerando…" : "Zerar a fila"}
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
