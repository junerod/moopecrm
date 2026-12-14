"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { apiClient } from "@/lib/api/client";
import { PuzzlePiece } from "@/lib/ui/icons";

interface Estado {
  data: { catalogo: boolean; cobranca: boolean };
}

export function ModulosClient() {
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: ["modulos"],
    queryFn: () => apiClient.get<Estado>("/api/v1/settings/modulos"),
  });
  const ligado = consulta.data?.data.catalogo === true;

  async function alternar(proximo: boolean) {
    try {
      await apiClient.patch("/api/v1/settings/modulos", { catalogo: proximo });
      toast.success(proximo ? "Catálogo ligado." : "Catálogo desligado.");
      await qc.invalidateQueries({ queryKey: ["modulos"] });
      await qc.invalidateQueries({ queryKey: ["catalogo-itens"] });
    } catch (err) {
      showApiError(err);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6" data-testid="modulos-pagina">
      <PageHeader
        icon={<AppIcon icon={PuzzlePiece} tone="amber" size="lg" />}
        titulo="Módulos"
        descricao="Cada função nasce desligada. Ligar o catálogo não manda mensagem e não emite cobrança."
      />
      <AppCard testid="modulo-catalogo">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Catálogo de produtos e serviços</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Com ele ligado, a equipe cadastra itens, a proposta pode levar essas linhas, a automação
              envia o item escolhido e o assistente só cita o valor que está na linha.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={ligado}
            data-testid="interruptor-catalogo"
            disabled={consulta.isLoading}
            onClick={() => void alternar(!ligado)}
            className="relative h-6 w-11 shrink-0 rounded-full bg-[var(--color-border)] aria-checked:bg-[var(--color-teal)]"
          >
            <span
              className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform aria-checked:translate-x-5"
              style={{ transform: ligado ? "translateX(1.25rem)" : undefined }}
            />
          </button>
        </div>
      </AppCard>
      <AppCard testid="modulo-cobranca">
        <h2 className="text-sm font-semibold">Cobrança</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Boleto e PIX ainda não saem daqui. Quando sair, a cobrança usa o valor já copiado na
          proposta, com uma pessoa confirmando antes de emitir. O catálogo é o passo que isso precisa.
        </p>
      </AppCard>
    </div>
  );
}
