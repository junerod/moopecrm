"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useCampanhas, useCancelarCampanha } from "@/hooks/campanhas/useCampanhas";
import { lerSettings, statusVisual } from "@/lib/campanhas/settings";
import { rotuloStatusCampanha, tomStatusCampanha } from "@/lib/campanhas/rotulos";
import { faixaDaCampanha, type FaixaDaCampanha } from "@/lib/campanhas/faixa";
import { AppCard } from "@/components/ds/AppCard";
import { EmptyState } from "@/components/ds/EmptyState";
import { StatusBadge } from "@/components/ds/StatusBadge";
import { Megaphone } from "@/lib/ui/icons";
import { CompararCampanhas } from "./comparar";

const FAIXAS: Array<{ id: FaixaDaCampanha; titulo: string; ajuda: string }> = [
  { id: "no_ar", titulo: "Saindo agora", ajuda: "Enviando ou com hora marcada." },
  { id: "preparando", titulo: "Ainda não saiu", ajuda: "Guardada ou montando a lista." },
  { id: "encerradas", titulo: "Já terminou", ajuda: "Concluída, cancelada ou que não saiu." },
];

export function CampanhasClient({ podeEnviar }: { podeEnviar: boolean }) {
  const lista = useCampanhas();
  const cancelar = useCancelarCampanha();
  const items = lista.data ?? [];
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [faixa, setFaixa] = useState<FaixaDaCampanha | null>(null);

  function marcarParaComparar(id: string) {
    setEscolhidas((atual) => {
      if (atual.includes(id)) return atual.filter((x) => x !== id);
      if (atual.length >= 2) return [atual[1]!, id];
      return [...atual, id];
    });
  }

  const par = escolhidas
    .map((id) => items.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof items[number]> => Boolean(c));

  const contagem = (alvo: FaixaDaCampanha) =>
    items.filter((c) => faixaDaCampanha(statusVisual(c.status, lerSettings(c.settings))) === alvo).length;

  const visiveis = items.filter((c) => {
    if (!faixa) return true;
    return faixaDaCampanha(statusVisual(c.status, lerSettings(c.settings))) === faixa;
  });

  const COR_FAIXA: Record<FaixaDaCampanha, string> = {
    no_ar: "#0f766e",
    preparando: "#b45309",
    encerradas: "#0b1f3a",
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" data-testid="campanhas-resumo" role="group" aria-label="Filtrar campanhas">
        <button
          type="button"
          aria-pressed={faixa === null}
          onClick={() => setFaixa(null)}
          className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ${
            faixa === null
              ? "!bg-[#1677ff] !text-white"
              : "bg-[var(--color-surface)] text-[var(--color-text)] ring-1 ring-[var(--color-border)]"
          }`}
        >
          Todas
          <span className="tabular-nums">{items.length}</span>
        </button>
        {FAIXAS.map((c) => {
          const ativo = faixa === c.id;
          return (
            <button
              key={c.id}
              type="button"
              data-testid={`campanha-faixa-${c.id}`}
              aria-pressed={ativo}
              title={c.ajuda}
              onClick={() => setFaixa((atual) => (atual === c.id ? null : c.id))}
              className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ${
                ativo ? "!text-white" : "bg-[var(--color-surface)] text-[var(--color-text)] ring-1 ring-[var(--color-border)]"
              }`}
              style={ativo ? { background: COR_FAIXA[c.id] } : undefined}
            >
              {c.titulo}
              <span className="tabular-nums">{contagem(c.id)}</span>
            </button>
          );
        })}
      </div>

      {items.length >= 2 ? (
        <p className="text-xs text-[var(--color-text-muted)]" data-testid="campanhas-comparar-ajuda">
          Marque duas para comparar o que saiu e quem respondeu.
        </p>
      ) : null}

      {par.length === 2 && par[0]?.metricas && par[1]?.metricas ? (
        <CompararCampanhas
          nomeA={par[0].name}
          nomeB={par[1].name}
          a={par[0].metricas}
          b={par[1].metricas}
        />
      ) : null}

      <div className="hidden px-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] md:grid md:grid-cols-[1.4fr_0.8fr_0.8fr_0.6fr_1fr_auto] md:gap-3">
        <span>Nome</span>
        <span>Canal</span>
        <span>Ritmo</span>
        <span>Enviadas</span>
        <span>Pausa</span>
        <span className="sr-only">Ações</span>
      </div>
      <ul className="space-y-2 md:space-y-0" data-testid="campanhas-lista">
        {visiveis.length === 0 ? (
          <li>
            <EmptyState
              icon={Megaphone}
              tone="violet"
              titulo={faixa ? "Nada neste filtro" : "Nenhuma campanha ainda"}
              frase={
                faixa
                  ? "Toque em Todas para ver a lista inteira."
                  : "Campanha no WhatsApp abre seis passos: o motivo, para quem, a mensagem, por onde, quando, e a conferência."
              }
              acao={
                podeEnviar ? (
                  <Button asChild data-testid="campanha-nova-empty">
                    <Link href="/app/campanhas/nova">Campanha no WhatsApp</Link>
                  </Button>
                ) : undefined
              }
            />
          </li>
        ) : (
          visiveis.map((c) => {
            const settings = lerSettings(c.settings);
            const vis = statusVisual(c.status, settings);
            const canal =
              settings.channels === "ambos"
                ? "WhatsApp + e-mail"
                : settings.channels === "email"
                  ? "E-mail"
                  : "WhatsApp";
            const m = c.metricas;
            return (
              <li key={c.id} data-status={vis === "preparing" ? "preparing" : c.status}>
                <div className="flex items-stretch gap-2">
                  <Link
                    href={`/app/campanhas/${c.id}`}
                    data-testid={`campanha-abrir-${c.id}`}
                    className="min-w-0 flex-1 cursor-pointer"
                  >
                    <AppCard hover className="grid grid-cols-1 gap-2 md:grid-cols-[1.4fr_0.8fr_0.8fr_0.6fr_1fr] md:items-center md:gap-3">
                      <p className="truncate text-sm font-semibold text-[var(--color-text)]">
                        {c.name}
                      </p>
                      <p>
                        <span className="font-semibold md:hidden">Canal · </span>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold !text-white ${
                            canal === "E-mail"
                              ? "bg-[#b45309]"
                              : canal === "WhatsApp + e-mail"
                                ? "bg-[#5b21b6]"
                                : "bg-[#0f766e]"
                          }`}
                        >
                          {canal}
                        </span>
                      </p>
                      <p>
                        <span className="font-semibold md:hidden">Ritmo · </span>
                        <StatusBadge tone={tomStatusCampanha(vis)}>{rotuloStatusCampanha(vis)}</StatusBadge>
                      </p>
                      <p className="text-sm tabular-nums text-[var(--color-text)]">
                        <span className="font-semibold md:hidden">Enviadas · </span>
                        {m?.enviadas ?? 0}
                      </p>
                      <p className="truncate text-sm text-[var(--color-text)]">
                        <span className="font-semibold md:hidden">Pausa · </span>
                        {settings.pausa_motivo ?? "—"}
                      </p>
                    </AppCard>
                  </Link>
                  {items.length >= 2 ? (
                    <Button
                      size="sm"
                      variant={escolhidas.includes(c.id) ? "default" : "outline"}
                      className="self-center"
                      data-testid={`campanha-comparar-${c.id}`}
                      onClick={() => marcarParaComparar(c.id)}
                    >
                      {escolhidas.includes(c.id) ? "Nesta comparação" : "Comparar"}
                    </Button>
                  ) : null}
                  {podeEnviar &&
                  (c.status === "running" || c.status === "scheduled" || vis === "preparing") ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="self-center"
                      data-testid={`campanha-cancelar-${c.id}`}
                      onClick={() => cancelar.mutate(c.id)}
                    >
                      Cancelar
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}

