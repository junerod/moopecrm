"use client";
import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useClaimConversation } from "@/hooks/inbox/useClaimConversation";
import { useAtRiskLeads, type AtRiskLead } from "@/hooks/leads/useAtRiskLeads";
import { SEM_NOME } from "@/lib/contacts/rotulo-do-contato";
import type { RiskBucket } from "@/lib/leads/risk-radar";
import { duracaoHumana, tempoDecorrido } from "@/lib/tempo/duracao-humana";
import {
  ArrowRight,
  CaretDown,
  CheckCircle,
  ClockCountdown,
  PaperPlaneTilt,
  Warning,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** Uma grade só, no cabeçalho e na linha. A coluna da pessoa é a que cresce. */
const GRADE =
  "md:grid md:grid-cols-[5.75rem_minmax(0,1.6fr)_minmax(8rem,0.8fr)_minmax(9rem,1fr)_auto] md:items-center md:gap-x-3";

const RISK_META: Record<
  Exclude<RiskBucket, "em_dia">,
  { label: string; variant: "error" | "warning" | "info" }
> = {
  critico: { label: "Crítico", variant: "error" },
  em_risco: { label: "Em risco", variant: "warning" },
  em_voo: { label: "Em voo", variant: "info" },
};

function coldFor(hours: number): string {
  return `parado há ${tempoDecorrido(hours)}`;
}

function followupWhen(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return "agora";
  return `em ${duracaoHumana(diffMs / 1000)}`;
}

type Sinal = Exclude<RiskBucket, "em_dia">;

const SINAIS: Array<{ id: Sinal; rotulo: string; classe: string }> = [
  { id: "critico", rotulo: "crítico", classe: "bg-[#9f1239]" },
  { id: "em_risco", rotulo: "em risco", classe: "bg-[#b45309]" },
  { id: "em_voo", rotulo: "em voo", classe: "bg-[#1677ff]" },
];

export function RiskRadarList() {
  const { data, isLoading } = useAtRiskLeads();
  const [listaAberta, setListaAberta] = useState(false);
  const [sinal, setSinal] = useState<Sinal | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  // O vazio só é vazio se as DUAS listas estiverem vazias. Sem esta condição,
  // uma organização com 8 demandas sem próximo passo e nenhum lead frio veria
  // "Nenhuma demanda em risco" — escondendo exatamente o vazamento que o
  // invariante 4 existe para denunciar.
  const semPasso = data?.sem_proximo_passo ?? [];
  if (!data || (data.total === 0 && semPasso.length === 0)) {
    return (
      <div
        className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center"
        data-testid="radar-empty"
      >
        <CheckCircle size={28} className="text-success-fg/70" aria-hidden />
        <p className="text-sm font-medium">Nenhuma demanda em risco</p>
        <p className="text-xs text-muted-foreground">
          Toda demanda aberta teve atividade recente ou já tem um retorno agendado.
        </p>
      </div>
    );
  }

  const visiveis = sinal ? data.items.filter((lead) => lead.risk === sinal) : data.items;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* INVARIANTE 4 em forma acionável: a contagem fica numa linha. A lista
          só abre no chevron — cinquenta nomes sempre visíveis empurravam o
          trabalho para baixo da dobra. */}
      {semPasso.length > 0 ? (
        <section
          className="rounded-lg border border-warning/30 bg-warning-bg"
          data-testid="radar-sem-proximo-passo"
        >
          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 text-left"
            aria-expanded={listaAberta}
            onClick={() => setListaAberta((aberto) => !aberto)}
          >
            <Warning size={16} className="shrink-0 text-warning-fg" aria-hidden />
            <p className="min-w-0 flex-1 text-sm font-medium">
              {semPasso.length}{" "}
              {semPasso.length === 1
                ? "demanda aberta sem próximo passo"
                : "demandas abertas sem próximo passo"}
            </p>
            <CaretDown
              size={16}
              aria-hidden
              className={cn("shrink-0 text-muted-foreground transition-transform", listaAberta && "rotate-180")}
            />
          </button>
          {listaAberta ? (
            <div className="border-t border-warning/20 px-3 py-2">
              <p className="mb-2 text-xs text-muted-foreground">
                Ninguém marcou o que acontece a seguir. Toque no nome para abrir a pessoa.
              </p>
              <ul className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                {semPasso.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/app/contacts/${d.contact_id}`}
                      className="flex items-baseline justify-between gap-3 rounded-md px-1 py-1 text-xs hover:bg-warning-bg"
                    >
                      <span className="truncate">{d.contact_name ?? SEM_NOME}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        aberta há {tempoDecorrido(d.horas_aberta)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid grid-cols-3 gap-2" data-testid="radar-counts">
        {SINAIS.map((item) => {
          const ativo = sinal === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={ativo}
              onClick={() => setSinal(ativo ? null : item.id)}
              className={cn(
                "rounded-2xl px-3 py-3 text-left !text-white",
                item.classe,
                ativo && "ring-2 ring-white ring-offset-2 ring-offset-[var(--color-bg)]",
              )}
            >
              <p className="text-2xl font-bold tabular-nums leading-none">{data.counts[item.id]}</p>
              <p className="mt-1 text-sm font-semibold">{item.rotulo}</p>
            </button>
          );
        })}
      </div>

      <div className={cn("hidden px-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)] md:grid", GRADE)}>
        <span>Sinal</span>
        <span>Pessoa</span>
        <span>Desde quando</span>
        <span>Próximo passo</span>
        <span className="text-right">Ação</span>
      </div>
      {visiveis.length === 0 ? (
        <p className="px-1 py-6 text-center text-sm text-muted-foreground">
          {sinal ? "Nada neste sinal." : "Nenhuma demanda esfriou além do aviso acima."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2 md:gap-0">
          {visiveis.map((lead) => (
            <RadarRow key={lead.id} lead={lead} />
          ))}
        </ul>
      )}
    </div>
  );
}

function RadarRow({ lead }: { lead: AtRiskLead }) {
  const meta = RISK_META[lead.risk as Exclude<RiskBucket, "em_dia">] ?? RISK_META.em_risco;
  const href = lead.conversation_id
    ? `/app/inbox?id=${lead.conversation_id}`
    : `/app/pipelines/${lead.pipeline_id}`;

  const claim = useClaimConversation();
  const qc = useQueryClient();

  // Dono do NEGÓCIO — humano OU agente (0070). Antes desta linha o radar lia só
  // `owner_user_id`, então um lead que a IA trabalha há dezenas de turnos aparecia
  // como "Sem dono" e mandava um humano resgatar o que já estava sendo tocado.
  // A distinção é a MESMA do card (OwnerBadge): geométrica, nunca ícone de robô —
  // uma fonte de verdade para "quem é o dono", em todas as telas.
  const dono =
    lead.owner_kind === "ai"
      ? `Agente: ${lead.owner_agent_name ?? "sem nome"}`
      : lead.owner_user_id || lead.assignee_kind === "user"
        ? "Com atendente"
        : lead.assignee_kind === "ai"
          ? "Assistente na conversa"
          : "Sem dono";

  // "Assumir" é tirar da IA e trazer para si: continua valendo enquanto não há
  // dono HUMANO — dono agente não bloqueia o handoff, é justamente o caso dele.
  const ownedByHuman = Boolean(lead.owner_user_id) || lead.assignee_kind === "user";
  const canClaim = Boolean(lead.conversation_id) && !ownedByHuman;

  function handleClaim() {
    if (!lead.conversation_id) return;
    claim.mutate(
      { conversation_id: lead.conversation_id },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["leads-at-risk"] });
          toast.success("Você assumiu a demanda");
        },
      },
    );
  }

  return (
    <li
      data-testid="radar-item"
      data-risk={lead.risk}
      className={cn(
        "flex flex-col gap-1.5 rounded-xl bg-[var(--color-surface)] px-3 py-2.5 text-[var(--color-text)] ring-1 ring-[var(--color-border)]",
        "md:rounded-none md:bg-transparent md:px-1 md:py-2 md:ring-0 md:border-b md:border-[var(--color-border)]",
        GRADE,
      )}
    >
      <Badge variant={meta.variant} className="w-fit shrink-0">
        {meta.label}
      </Badge>
      <Link href={href} className="min-w-0">
        <p className="truncate text-sm font-medium">{lead.title}</p>
        <p className="truncate text-xs text-muted-foreground">{lead.contact_name ?? SEM_NOME}</p>
      </Link>
      <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground md:block">
        <ClockCountdown size={13} className="shrink-0 md:hidden" aria-hidden />
        <span className="whitespace-nowrap">{coldFor(lead.hours_since_activity)}</span>
        <span className="text-muted-foreground/70 md:mt-0.5 md:block" data-testid="radar-assignee">
          {dono}
        </span>
      </p>
      {lead.in_flight && lead.next_followup_at ? (
        <p className="flex min-w-0 items-center gap-1 text-xs text-info-fg">
          <PaperPlaneTilt size={13} className="shrink-0" aria-hidden />
          <span className="truncate">Assistente retorna {followupWhen(lead.next_followup_at)}</span>
        </p>
      ) : (
        <p className="flex min-w-0 items-center gap-1 text-xs text-warning-fg">
          <Warning size={13} className="shrink-0" aria-hidden />
          <span className="truncate">Sem próximo passo agendado</span>
        </p>
      )}
      <div className="flex shrink-0 items-center justify-end gap-2">
        {canClaim ? (
          <Button
            size="sm"
            variant="outline"
            disabled={claim.isPending}
            onClick={handleClaim}
            data-testid="radar-claim"
          >
            Assumir
          </Button>
        ) : null}
        <Link href={href} aria-label="Abrir" className="text-muted-foreground">
          <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </li>
  );
}
