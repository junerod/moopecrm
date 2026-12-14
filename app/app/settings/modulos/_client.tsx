"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { PageHeader } from "@/components/ds/PageHeader";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useModulos } from "@/hooks/modulos/useModulos";
import { apiClient } from "@/lib/api/client";
import { PuzzlePiece } from "@/lib/ui/icons";

export function ModulosClient() {
  const qc = useQueryClient();
  const consulta = useModulos();
  const catalogo = consulta.data?.data.catalogo === true;
  const diagnostico = consulta.data?.data.diagnostico === true;

  async function alternar(chave: "catalogo" | "diagnostico", proximo: boolean) {
    try {
      await apiClient.patch("/api/v1/settings/modulos", { [chave]: proximo });
      toast.success(proximo ? "Módulo ligado." : "Módulo desligado.");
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
        descricao="Cada função nasce desligada. O menu da esquerda só mostra a que estiver ligada."
      />
      <Interruptor
        testid="modulo-catalogo"
        interruptor="interruptor-catalogo"
        titulo="Catálogo de produtos e serviços"
        texto="Ligado, Produtos e serviços entra no menu. A equipe cadastra itens, a proposta pode levar essas linhas, e o assistente só cita o valor que está na linha."
        ligado={catalogo}
        disabled={consulta.isLoading}
        onClick={() => void alternar("catalogo", !catalogo)}
      />
      <Interruptor
        testid="modulo-diagnostico"
        interruptor="interruptor-diagnostico"
        titulo="Diagnóstico"
        texto="Nasce ligado. No menu e no início dá para perguntar o que está acontecendo. A conversa só lê: não manda mensagem e não move o funil. Desligar esconde os dois."
        ligado={diagnostico}
        disabled={consulta.isLoading}
        onClick={() => void alternar("diagnostico", !diagnostico)}
      />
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

function Interruptor({
  testid,
  interruptor,
  titulo,
  texto,
  ligado,
  disabled,
  onClick,
}: {
  testid: string;
  interruptor: string;
  titulo: string;
  texto: string;
  ligado: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <AppCard testid={testid}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">{titulo}</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{texto}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={ligado}
          aria-label={titulo}
          data-testid={interruptor}
          disabled={disabled}
          onClick={onClick}
          className="relative h-6 w-11 shrink-0 rounded-full bg-[var(--color-border)] aria-checked:bg-[var(--color-teal)]"
        >
          <span
            className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform"
            style={{ transform: ligado ? "translateX(1.25rem)" : undefined }}
          />
        </button>
      </div>
    </AppCard>
  );
}
