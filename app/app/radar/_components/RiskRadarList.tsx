"use client";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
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
  CheckCircle,
  ClockCountdown,
  PaperPlaneTilt,
  Warning,
} from "@/lib/ui/icons";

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

export function RiskRadarList() {
  const { data, isLoading } = useAtRiskLeads();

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

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex justify-end">
        <AjudaDaTela
          testid="ajuda-radar"
          titulo="O que o radar mostra"
          texto="É quem esfriou. O sinal diz a urgência. A pessoa é o contato. Desde quando conta o tempo parado. O que fazer é assumir a conversa ou abrir o quadro."
          passos={[
            "Crítico pede ação agora. Em risco ainda dá tempo. Em voo já tem um retorno marcado.",
            "Assumir traz a conversa para você.",
            "Toque na linha para abrir a conversa ou o quadro.",
          ]}
          capitulo="primeiro-acesso"
        />
      </div>
      {/* INVARIANTE 4 em forma acionável: o índice de atrito publica a CONTAGEM
          ("N demandas abertas sem próximo passo"); contagem sem lugar para agir
          viola o invariante 5. Esta é a lista que responde "e daí?". */}
      {semPasso.length > 0 ? (
        <section
          className="rounded-lg border border-warning-border bg-warning-bg/40 p-3"
          data-testid="radar-sem-proximo-passo"
        >
          <p className="text-sm font-medium">
            {semPasso.length}{" "}
            {semPasso.length === 1
              ? "demanda aberta sem próximo passo"
              : "demandas abertas sem próximo passo"}
          </p>
          <p className="mb-2 text-xs text-muted-foreground">
            Ninguém marcou o que acontece a seguir. Cada uma é alguém esperando sem que nada
            esteja combinado.
          </p>
          <ul className="flex flex-col gap-1">
            {semPasso.slice(0, 8).map((d) => (
              <li key={d.id} className="flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate">{d.contact_name ?? SEM_NOME}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  aberta há {tempoDecorrido(d.horas_aberta)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" data-testid="radar-counts">
        <article className="rounded-2xl bg-[#9f1239] px-4 py-4 !text-white">
          <p className="text-3xl font-bold tabular-nums leading-none">{data.counts.critico}</p>
          <p className="mt-2 text-sm font-semibold">crítico</p>
        </article>
        <article className="rounded-2xl bg-[#b45309] px-4 py-4 !text-white">
          <p className="text-3xl font-bold tabular-nums leading-none">{data.counts.em_risco}</p>
          <p className="mt-2 text-sm font-semibold">em risco</p>
        </article>
        <article className="rounded-2xl bg-[#1677ff] px-4 py-4 !text-white">
          <p className="text-3xl font-bold tabular-nums leading-none">{data.counts.em_voo}</p>
          <p className="mt-2 text-sm font-semibold">em voo</p>
        </article>
      </div>

      <div className="hidden px-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] md:grid md:grid-cols-[7rem_1fr_11rem_auto] md:gap-3">
        <span>Sinal</span>
        <span>Pessoa</span>
        <span>Desde quando</span>
        <span>O que fazer</span>
      </div>
      <ul className="flex flex-col gap-2 md:gap-0">
        {data.items.map((lead) => (
          <RadarRow key={lead.id} lead={lead} />
        ))}
      </ul>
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
      className="grid grid-cols-1 gap-2 rounded-2xl bg-[var(--color-surface)] p-3 text-[var(--color-text)] ring-1 ring-[var(--color-border)] md:grid-cols-[7rem_1fr_11rem_auto] md:items-center md:gap-3 md:rounded-none md:bg-transparent md:px-1 md:ring-0 md:border-b md:border-[var(--color-border)]"
    >
      <Link href={href} className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3">
        <Badge variant={meta.variant} className="mt-0.5 shrink-0">
          {meta.label}
        </Badge>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{lead.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {lead.contact_name ? <span className="truncate">{lead.contact_name}</span> : null}
            <span className="inline-flex items-center gap-1">
              <ClockCountdown size={13} aria-hidden />
              {coldFor(lead.hours_since_activity)}
            </span>
            <span className="inline-flex items-center gap-1" data-testid="radar-assignee">
              {dono}
            </span>
          </p>
          {lead.in_flight && lead.next_followup_at ? (
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-info-fg">
              <PaperPlaneTilt size={13} aria-hidden />
              Assistente retorna {followupWhen(lead.next_followup_at)}
            </p>
          ) : (
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-warning-fg">
              <Warning size={13} aria-hidden />
              Sem próximo passo agendado
            </p>
          )}
        </div>
      </Link>
      <div className="flex shrink-0 items-center gap-2 self-center">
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
        <ArrowRight size={16} className="text-muted-foreground" aria-hidden />
      </div>
    </li>
  );
}
