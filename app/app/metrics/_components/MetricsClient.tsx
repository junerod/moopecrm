"use client";
import { useState } from "react";

import { useAttendantMetrics, type AttendantMetric } from "@/hooks/metrics/useAttendantMetrics";
import { useSupervisao } from "@/hooks/supervisao/useSupervisao";
import { AtritoPanel } from "./AtritoPanel";
import { RetratoDoFunil } from "@/components/indicadores/RetratoDoFunil";
import { useTeamMembers } from "@/hooks/team/useTeamMembers";
import type { PeriodoPronto } from "@/lib/supervisao/periodo";
import { CartaoDeIndicador } from "@/components/indicadores/CartaoDeIndicador";
import { AJUDA_DOS_INDICADORES } from "@/lib/escritorio/secretaria";
import { duracaoHumana } from "@/lib/tempo/duracao-humana";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL = "__all__";

function formatDuration(seconds: number | null): string {
  return duracaoHumana(seconds);
}

function attendantLabel(a: AttendantMetric): string {
  return a.name ?? a.email ?? `Atendente ${a.user_id.slice(0, 8)}`;
}

interface Props {
  canCompare: boolean;
  currentUserId: string;
}

export function MetricsClient({ canCompare, currentUserId }: Props) {
  const [owner, setOwner] = useState<string>(ALL);
  const [periodo, setPeriodo] = useState<PeriodoPronto>("30d");
  const selectedOwner = owner === ALL ? null : owner;
  const { data, isLoading, isError } = useAttendantMetrics(selectedOwner);
  const supervisao = useSupervisao(periodo, canCompare);
  // Opções do filtro: só manager+ (a rota /team é manager+). Agent nem vê o filtro.
  const team = useTeamMembers({ enabled: canCompare });

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  if (isError || !data) return <p className="text-sm text-destructive">Erro ao carregar métricas.</p>;

  const metrics = data.data;
  const funnelTotal = metrics.funnel.reduce((acc, s) => acc + s.count, 0);
  const maxCount = Math.max(1, ...metrics.funnel.map((s) => s.count));

  return (
    <div className="flex flex-col gap-6">
      {canCompare ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2" data-testid="desempenho-periodo">
            {(["hoje", "7d", "30d"] as const).map((p) => (
              <button
                key={p}
                type="button"
                className={`min-h-11 rounded-md border px-3 py-2 text-sm ${periodo === p ? "bg-primary text-primary-foreground" : "bg-background"}`}
                onClick={() => setPeriodo(p)}
              >
                {p === "hoje" ? "Hoje" : p === "7d" ? "7 dias" : "30 dias"}
              </button>
            ))}
          </div>
          <span className="text-sm text-muted-foreground">Atendente</span>
          <Select value={owner} onValueChange={setOwner}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Todos os atendentes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos os atendentes</SelectItem>
              {(team.data?.data ?? [])
                .filter((m) => m.role !== "viewer")
                .map((m) => (
                  <SelectItem key={m.user_id} value={m.user_id}>
                    {m.full_name ?? m.email ?? m.user_id.slice(0, 8)}
                    {m.user_id === currentUserId ? " (você)" : ""}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {/* Acima do funil e da performance de propósito: é o número do sistema
          inteiro, ao qual as métricas de área se subordinam (doutrina §3.6).
          Não filtra por atendente — atrito é propriedade do sistema, e quebrá-lo
          por pessoa convida a otimização local que degrada o todo. */}
      {canCompare && supervisao.data ? (
        <>
          <Card data-testid="desempenho-atendimento">
            <CardHeader>
              <CardTitle className="text-base">Atendimento</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 text-sm min-[420px]:grid-cols-2 xl:grid-cols-3">
              <CartaoDeIndicador rotulo="Aguardando na fila" valor={supervisao.data.atendimento.fila} ajuda={AJUDA_DOS_INDICADORES.fila} tom="amber" />
              <CartaoDeIndicador rotulo="Espera mais antiga" valor={formatDuration(supervisao.data.atendimento.espera_mais_antiga_s)} ajuda={AJUDA_DOS_INDICADORES.espera} tom="rose" />
              <CartaoDeIndicador rotulo="Espera recente" valor={formatDuration(supervisao.data.atendimento.espera_da_fila_ativa_s)} ajuda={AJUDA_DOS_INDICADORES.esperaRecente} tom="sky" />
              <CartaoDeIndicador rotulo="Paradas há mais de 7 dias" valor={supervisao.data.atendimento.fila_parada} ajuda={AJUDA_DOS_INDICADORES.paradas} tom="rose" />
              <CartaoDeIndicador rotulo="1ª resposta média" valor={formatDuration(supervisao.data.atendimento.primeira_resposta_media_s)} ajuda={AJUDA_DOS_INDICADORES.primeira} tom="sky" />
              <CartaoDeIndicador rotulo="Conversas abertas" valor={supervisao.data.atendimento.conversas_abertas} ajuda={AJUDA_DOS_INDICADORES.abertas} tom="sky" />
            </CardContent>
          </Card>
          <Card data-testid="desempenho-comercial">
            <CardHeader>
              <CardTitle className="text-base">Comercial</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 text-sm min-[420px]:grid-cols-2 xl:grid-cols-4">
              <CartaoDeIndicador rotulo="Clientes novos" valor={supervisao.data.comercial.leads_novos} ajuda={AJUDA_DOS_INDICADORES.novos} tom="sky" />
              <CartaoDeIndicador rotulo="Casos abertos" valor={supervisao.data.comercial.oportunidades_abertas} ajuda={AJUDA_DOS_INDICADORES.abertos} tom="amber" />
              <CartaoDeIndicador rotulo="Sem próxima ação" valor={supervisao.data.comercial.sem_proxima_acao} ajuda={AJUDA_DOS_INDICADORES.semPasso} tom="amber" />
              <CartaoDeIndicador rotulo="Passos atrasados" valor={supervisao.data.comercial.atrasadas} ajuda={AJUDA_DOS_INDICADORES.atrasadas} tom="rose" />
              <CartaoDeIndicador rotulo="Contratados" valor={supervisao.data.comercial.ganhos} ajuda={AJUDA_DOS_INDICADORES.ganhos} tom="emerald" />
              <CartaoDeIndicador rotulo="Não contratados" valor={supervisao.data.comercial.perdidos} ajuda={AJUDA_DOS_INDICADORES.perdidos} tom="rose" />
              <CartaoDeIndicador
                rotulo="Conversão"
                valor={
                  supervisao.data.comercial.conversao == null
                    ? "—"
                    : `${Math.round(supervisao.data.comercial.conversao * 100)}%`
                }
                ajuda={AJUDA_DOS_INDICADORES.conversao}
                tom="emerald"
              />
            </CardContent>
          </Card>
          {supervisao.data ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground">
                O desenho é da empresa inteira. O filtro de atendente vale para a tabela — saúde
                quebrada por pessoa premia quem empurra caso ruim.
              </p>
              <RetratoDoFunil
                funil={supervisao.data.funil}
                ritmo={supervisao.data.ritmo}
                saude={supervisao.data.saude}
              />
            </div>
          ) : null}
          <Card data-testid="desempenho-inteligencia">
            <CardHeader>
              <CardTitle className="text-base">Inteligência e Facejus</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 text-sm min-[420px]:grid-cols-2">
              <CartaoDeIndicador
                rotulo="Chamadas de IA"
                valor={supervisao.data.inteligencia.chamadas}
                ajuda={AJUDA_DOS_INDICADORES.ia}
                tom="violet"
              />
              <CartaoDeIndicador
                rotulo="Custo de IA"
                valor={(supervisao.data.inteligencia.custo_cents / 100).toLocaleString("en-US", {
                  style: "currency",
                  currency: "USD",
                })}
                ajuda={AJUDA_DOS_INDICADORES.ia}
                tom="violet"
              />
              <CartaoDeIndicador
                rotulo="Ações no Facejus"
                valor={supervisao.data.inteligencia.acoes_facejus}
                ajuda={AJUDA_DOS_INDICADORES.facejus}
                tom="sky"
              />
            </CardContent>
          </Card>
          <Card data-testid="desempenho-campanhas">
            <CardHeader>
              <CardTitle className="text-base">Campanhas</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 text-sm min-[420px]:grid-cols-2 md:grid-cols-4">
              <CartaoDeIndicador rotulo="Executadas" valor={supervisao.data.campanhas.executadas} ajuda={AJUDA_DOS_INDICADORES.campanhaExecutadas} tom="sky" />
              <CartaoDeIndicador rotulo="Enviados" valor={supervisao.data.campanhas.enviados} ajuda={AJUDA_DOS_INDICADORES.campanhaEnviados} tom="sky" />
              <CartaoDeIndicador rotulo="Respostas" valor={supervisao.data.campanhas.respostas} ajuda={AJUDA_DOS_INDICADORES.campanhaRespostas} tom="emerald" />
              <CartaoDeIndicador rotulo="Leads associados" valor={supervisao.data.campanhas.leads_associados} ajuda={AJUDA_DOS_INDICADORES.campanhaLeads} tom="violet" />
              <CartaoDeIndicador rotulo="Pedidos para parar" valor={supervisao.data.campanhas.opt_outs} ajuda={AJUDA_DOS_INDICADORES.campanhaOptout} tom="rose" />
              <CartaoDeIndicador rotulo="Ganhos" valor={supervisao.data.campanhas.ganhos} ajuda={AJUDA_DOS_INDICADORES.campanhaGanhos} tom="emerald" />
              <CartaoDeIndicador rotulo="Perdas" valor={supervisao.data.campanhas.perdidos} ajuda={AJUDA_DOS_INDICADORES.campanhaPerdas} tom="rose" />
              <CartaoDeIndicador
                rotulo="Receita ganha"
                valor={(supervisao.data.campanhas.valor_ganho_cents / 100).toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
                ajuda={AJUDA_DOS_INDICADORES.campanhaReceita}
                tom="emerald"
              />
            </CardContent>
          </Card>
          {supervisao.data.origem.length > 0 ? (
            <Card data-testid="desempenho-origem">
              <CardHeader>
                <CardTitle className="text-base">De onde vêm — e de onde se perde</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {supervisao.data.origem.map((o) => (
                  <div
                    key={o.chave}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 py-1.5 last:border-0"
                  >
                    <span className="font-medium">{o.rotulo}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {o.novos} novos · {o.ganhos} ganhos · {o.perdidos} perdas
                      {o.valor_ganho_cents
                        ? ` · ${(o.valor_ganho_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                        : ""}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {supervisao.data.conteudos && supervisao.data.conteudos.length > 0 ? (
            <Card data-testid="desempenho-conteudos">
              <CardHeader>
                <CardTitle className="text-base">Conteúdo que vendeu</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {supervisao.data.conteudos.map((c) => (
                  <div
                    key={c.titulo}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 py-1.5 last:border-0"
                  >
                    <span className="font-medium">{c.titulo}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {c.novos} leads · {c.ganhos} ganhos · {c.perdidos} perdas
                      {c.valor_ganho_cents
                        ? ` · ${(c.valor_ganho_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                        : ""}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {supervisao.data.perdas && supervisao.data.perdas.length > 0 ? (
            <Card data-testid="desempenho-perdas">
              <CardHeader>
                <CardTitle className="text-base">Por que se perde</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {supervisao.data.perdas.map((p) => (
                  <div
                    key={p.motivo}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 py-1.5 last:border-0"
                  >
                    <span className="font-medium">{p.motivo}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {p.quantidade} {p.quantidade === 1 ? "perda" : "perdas"}
                      {p.valor_cents
                        ? ` · ${(p.valor_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                        : ""}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </>
      ) : null}

      <AtritoPanel podeEditarRegua={canCompare} />

      {canCompare && !selectedOwner && supervisao.data ? null : (
      <Card data-testid="funil-gerencial">
        <CardHeader>
          <CardTitle className="text-base">
            Funil {selectedOwner ? "do atendente" : ""} · {funnelTotal}{" "}
            {funnelTotal === 1 ? "aberto" : "abertos"}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {metrics.funnel.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma etapa configurada.</p>
          ) : (
            metrics.funnel.map((s) => (
              <div key={s.stage_id} className="flex items-center gap-3">
                <span className="w-40 shrink-0 truncate text-sm">{s.stage_name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-[width]"
                    style={{ width: `${(s.count / maxCount) * 100}%` }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right text-sm tabular-nums">
                  {s.count}
                  {supervisao.data?.funil.find((f) => f.stage_id === s.stage_id)?.value_cents
                    ? ` · ${((supervisao.data.funil.find((f) => f.stage_id === s.stage_id)?.value_cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                    : ""}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
      )}

      <Card data-testid="desempenho-atendentes">
        <CardHeader>
          <CardTitle className="text-base">
            {canCompare ? "Performance por atendente" : "Sua performance"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {metrics.attendants.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sem atividade no período (ganhos/perdidos, conversas ou respostas).
            </p>
          ) : (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Atendente</TableHead>
                  <TableHead className="text-right">Ganhos</TableHead>
                  <TableHead className="text-right">Perdidos</TableHead>
                  <TableHead className="text-right">Conversas</TableHead>
                  <TableHead className="text-right">1ª resposta (média)</TableHead>
                  {canCompare ? (
                    <>
                      <TableHead className="text-right">Resolvidas</TableHead>
                      <TableHead className="text-right">Leads</TableHead>
                      <TableHead className="text-right">Atrasadas</TableHead>
                    </>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics.attendants.map((a) => (
                  <TableRow key={a.user_id}>
                    <TableCell className="font-medium">
                      {attendantLabel(a)}
                      {a.user_id === currentUserId ? (
                        <span className="text-muted-foreground"> (você)</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{a.won}</TableCell>
                    <TableCell className="text-right tabular-nums">{a.lost}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {a.conversations_handled}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatDuration(a.avg_first_response_seconds)}
                    </TableCell>
                    {canCompare ? (
                      <>
                        <TableCell className="text-right tabular-nums">
                          {supervisao.data?.atendentes.find((x) => x.user_id === a.user_id)?.resolvidas ?? "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {supervisao.data?.atendentes.find((x) => x.user_id === a.user_id)?.leads ?? "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {supervisao.data?.atendentes.find((x) => x.user_id === a.user_id)?.atrasadas ?? "—"}
                        </TableCell>
                      </>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
