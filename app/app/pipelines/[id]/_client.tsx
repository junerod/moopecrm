"use client";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useBoard } from "@/hooks/kanban/useBoard";
import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";

function formatError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object") {
    const obj = err as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown };
    if (typeof obj.message === "string") {
      const code = typeof obj.code === "string" ? ` [${obj.code}]` : "";
      return `${obj.message}${code}`;
    }
    try {
      return JSON.stringify(err);
    } catch {
      return "Erro desconhecido";
    }
  }
  return String(err);
}
import { KanbanBoard } from "@/components/kanban/KanbanBoard";
import { FilterBar } from "@/components/kanban/FilterBar";
import { BulkActionBar } from "@/components/kanban/BulkActionBar";
import { NewLeadDialog } from "@/components/kanban/NewLeadDialog";
import { Button } from "@/components/ui/button";
import { Plus } from "@/lib/ui/icons";
import type { LeadFilters } from "@/lib/kanban/filters";
import { applyFilters, filtersFromParams, filtersToParams } from "@/lib/kanban/filters";
import { idEfetivoDeNovosLeads } from "@/lib/leads/funil-de-nascimento";

export function PipelinePageClient({
  pipelineId,
  initialName,
  funis = [],
  inboundPipelineId = null,
}: {
  pipelineId: string;
  initialName: string;
  funis?: Array<{ id: string; name: string; is_default: boolean }>;
  inboundPipelineId?: string | null;
}) {
  const { data, isLoading, error, pulses, realtimeStatus, seguranca } = useBoard(pipelineId);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams]);
  const setFilters = useCallback(
    (next: LeadFilters) => {
      const qs = filtersToParams(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newOpen, setNewOpen] = useState(false);

  const filteredLeads = data ? applyFilters(data.leads, filters) : [];
  const inboundEfetivo = idEfetivoDeNovosLeads(funis, inboundPipelineId);

  return (
    <div
      className="flex h-[calc(100dvh-3.5rem)] max-md:-m-[var(--shell-pad)] max-md:h-[calc(100dvh-3.5rem)] md:h-[calc(100dvh-3.5rem-2*var(--shell-pad))] flex-col gap-3 overflow-hidden bg-[var(--color-bg)] max-md:p-[var(--shell-pad)]"
      // OBSERVÁVEL de propósito, e é a razão de existir desta linha: "a
      // assinatura morreu" e "nada aconteceu" produzem o MESMO silêncio na
      // tela, e sem este valor nem o produto nem o teste conseguem separar as
      // duas famílias de causa. Com ele, quem investiga olha DURANTE a rodada
      // que falha: `subscribed` manda procurar a montante (entrega, filtro, ou
      // o evento nunca saiu); `channel_error`/`timed_out`/`closed` já é a
      // resposta.
      //
      // Ainda NÃO religa — religar é desenho e merece bloco próprio. Isto aqui
      // é só parar de descartar o que já era calculado.
      data-realtime-status={realtimeStatus.toLowerCase()}
      // A rede de segurança fica OBSERVÁVEL pelo mesmo motivo do status do
      // canal: "a entrega morreu" e "nada aconteceu" têm a mesma aparência, que
      // é silêncio. Aqui o número de divergências é a diferença entre os dois —
      // e é o sinal que faltava para uma verificação poder APROVAR, e não só
      // reprovar.
      data-refetch-divergencias={seguranca.divergencias}
      data-refetch-em={seguranca.ultimaVerificacao ?? ""}
    >
      {/* `flex-col` no mobile: nome de funil comprido (é texto livre, sem
          limite curto) + botão na mesma linha sem quebra empurrava o botão pra
          fora da viewport em telas estreitas. De `sm:` pra cima volta a ser
          uma linha só, como sempre foi. */}
      <header className="flex shrink-0 flex-col gap-3 rounded-2xl bg-[#0b1f3a] p-3 text-white ring-1 ring-white/15 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight !text-white">
            {data?.pipeline.name ?? initialName}
          </h1>
          {funis.length > 1 ? (
            <label className="block text-sm font-medium !text-white/90">
              Trocar de funil
              <select
                className="mt-1 flex h-11 w-full max-w-md rounded-xl border border-white/20 !bg-white px-3 text-sm font-semibold !text-[#0b1f3a]"
                value={pipelineId}
                onChange={(e) => router.push(`/app/pipelines/${e.target.value}`)}
                data-testid="seletor-de-funil"
                aria-label="Funil"
              >
                {funis.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {inboundEfetivo === f.id ? " · Novos contatos" : ""}
                    {f.is_default ? " · Padrão" : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="text-sm !text-white/80">Arraste o card para a próxima coluna.</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AjudaDaTela
            tom="faixa"
            testid="ajuda-quadro"
            titulo="Como usar este quadro"
            texto="Cada coluna é uma etapa. O card é a pessoa. Arrastar muda a etapa. Trocar de funil não apaga nada: só abre o outro quadro."
            passos={[
              "Trocar de funil, no alto, abre outro processo sem sair da tela.",
              "Mudar colunas leva para o nome e a ordem das etapas deste funil.",
              "Novo lead cria um card neste quadro.",
              "Clique no card para ver a pessoa, a conversa e o histórico.",
            ]}
            capitulo="contatos-e-funis"
          />
          <Link
            href={`/app/settings/tenant/pipelines#etapas-${pipelineId}`}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-white px-3 text-sm font-semibold !text-[#0b1f3a]"
          >
            Mudar colunas
          </Link>
          <Button onClick={() => setNewOpen(true)} disabled={!data} className="h-11 shrink-0 !bg-[#1677ff] !text-white">
            <Plus size={16} className="mr-2" /> Novo Lead
          </Button>
        </div>
      </header>
      {data && (
        <NewLeadDialog
          open={newOpen}
          onOpenChange={setNewOpen}
          pipelineId={pipelineId}
          stages={data.stages}
        />
      )}
      <div className="shrink-0">
        <FilterBar filters={filters} onChange={setFilters} leads={data?.leads ?? []} />
      </div>
      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm">
          Não consegui carregar este funil:{" "}
          {formatError(error)}
        </div>
      ) : isLoading || !data ? (
        <div className="flex min-h-0 flex-1 animate-pulse items-center justify-center text-muted-foreground">
          Carregando…
        </div>
      ) : (
        <KanbanBoard
          pipelineId={pipelineId}
          stages={data.stages}
          leads={filteredLeads}
          pulses={pulses}
          pipeline={data.pipeline}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          leadInicial={searchParams.get("lead")}
          funis={funis.map((f) => ({ id: f.id, name: f.name }))}
        />
      )}
      <BulkActionBar
        selectedIds={selectedIds}
        stages={data?.stages ?? []}
        pipelineId={pipelineId}
        onClear={() => setSelectedIds([])}
      />
    </div>
  );
}
