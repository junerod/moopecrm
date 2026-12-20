"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiClient } from "@/lib/api/client";

export function CicloSdrForm({ initial }: { initial: { ligado: boolean } }) {
  const [ligado, setLigado] = useState(initial.ligado);
  const [salvo, setSalvo] = useState(initial.ligado);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelado = false;
    void apiClient
      .get<{ data: { ligado: boolean } }>("/api/v1/settings/ciclo-sdr")
      .then((r) => {
        if (cancelado) return;
        setLigado(r.data.ligado);
        setSalvo(r.data.ligado);
      })
      .catch(() => {
        /* a tela ainda mostra o valor lido no servidor */
      });
    return () => {
      cancelado = true;
    };
  }, []);

  function salvar(proximo: boolean) {
    startTransition(async () => {
      try {
        const r = await apiClient.patch<{ data: { ligado: boolean } }>(
          "/api/v1/settings/ciclo-sdr",
          { ligado: proximo },
        );
        setLigado(r.data.ligado);
        setSalvo(r.data.ligado);
        toast.success(r.data.ligado ? "Ciclo SDR ligado." : "Ciclo SDR desligado.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Não consegui salvar o ciclo SDR.");
      }
    });
  }

  return (
    <Card className="max-w-3xl space-y-4 p-4" data-testid="form-ciclo-sdr">
      <div>
        <h2 className="text-sm font-semibold">Próximo passo no card</h2>
        <p className="text-xs text-muted-foreground">
          O assistente qualifica e combina o próximo passo. Este comando diz se esse passo
          entra no card sozinho. Começa desligado, e desligar devolve o fluxo de aprovação.
        </p>
      </div>

      <p className="text-sm" data-testid="ciclo-sdr-estado">
        Agora: <strong>{ligado ? "ligado" : "desligado"}</strong>
      </p>

      <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        <li>Desligado: uma pessoa aprova o próximo passo antes de ele ir para o card. É o fluxo de hoje.</li>
        <li>Ligado: se o card ainda não tem próximo passo, o passo combinado entra nele.</li>
        <li>Passo que uma pessoa já escreveu não é trocado.</li>
        <li>O card não vai sozinho para ganho ou perda. Agenda, modo da IA e funis do assistente não mudam.</li>
      </ul>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          data-testid="ciclo-sdr-ligar"
          disabled={isPending || salvo}
          onClick={() => salvar(true)}
        >
          Ligar ciclo SDR
        </Button>
        <Button
          type="button"
          variant="outline"
          data-testid="ciclo-sdr-desligar"
          disabled={isPending || !salvo}
          onClick={() => salvar(false)}
        >
          Desligar ciclo SDR
        </Button>
      </div>
    </Card>
  );
}
