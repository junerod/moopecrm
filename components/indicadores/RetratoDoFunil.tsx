"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { KpisDeSupervisao } from "@/lib/supervisao/kpis";

const COR = "#0f766e";

function reais(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dias(n: number | null): string {
  if (n == null) return "sem tempo medido";
  if (n < 1) return "menos de 1 dia";
  return n === 1 ? "1 dia" : `${n} dias`;
}

export function RetratoDoFunil({
  funil,
  ritmo,
  saude,
}: {
  funil: KpisDeSupervisao["funil"];
  ritmo: KpisDeSupervisao["ritmo"];
  saude: KpisDeSupervisao["saude"];
}) {
  const porFunil = new Map<string, KpisDeSupervisao["funil"]>();
  for (const etapa of funil) {
    const nome = etapa.pipeline_name || "Funil";
    const lista = porFunil.get(nome) ?? [];
    lista.push(etapa);
    porFunil.set(nome, lista);
  }

  return (
    <div className="flex flex-col gap-4" data-testid="retrato-do-funil">
      <div className="grid gap-4 lg:grid-cols-[minmax(16rem,0.9fr)_minmax(0,1.1fr)]">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">Saúde da operação</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            100 é saudável neste eixo. A nota não aparece sozinha: a conta fica ao lado.
            Eixo sem casos no período não entra — inventar zero seria mentira.
          </p>
          {saude.length < 3 ? (
            <p className="mt-6 text-sm text-muted-foreground">
              Ainda não há base para o desenho. Ele aparece quando houver fila, demanda ou
              desfecho para comparar.
            </p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={saude} cx="50%" cy="50%" outerRadius="70%">
                  <PolarGrid />
                  <PolarAngleAxis dataKey="eixo" tick={{ fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar dataKey="nota" stroke={COR} fill={COR} fillOpacity={0.28} />
                  <Tooltip formatter={(value) => [`${value} de 100`, "Nota"]} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">O que fazer se piorar</h3>
          {saude.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Sem fila, sem demanda aberta e sem ganho ou perda no período, não há decisão para
              tomar a partir daqui.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {saude.map((eixo) => (
                <li key={eixo.eixo} className="border-b border-border/60 pb-3 last:border-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium">{eixo.eixo}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">{eixo.nota}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{eixo.leitura}</p>
                  <p className="mt-1 text-xs">{eixo.sePiorar}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Mediana até ganhar</p>
          <p className="mt-1 text-lg font-medium tabular-nums">{dias(ritmo.mediana_dias_ate_ganho)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {ritmo.ganhos_com_data === 0
              ? "Nenhum ganho com data de entrada no período."
              : `${ritmo.ganhos_com_data} ganhos, da entrada até o fechamento.`}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Mediana até perder</p>
          <p className="mt-1 text-lg font-medium tabular-nums">{dias(ritmo.mediana_dias_ate_perda)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {ritmo.perdas_com_data === 0
              ? "Nenhuma perda com data de entrada no período."
              : `${ritmo.perdas_com_data} perdas. Se for bem menor que o ganho, o funil está descartando cedo.`}
          </p>
        </div>
      </div>

      {[...porFunil.entries()].map(([nome, etapas]) => (
        <div key={nome} className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">{nome}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Pessoas paradas em cada etapa agora, e há quantos dias a mediana está lá. Valor é o
            que está aberto, não o que já fechou.
          </p>
          {etapas.every((e) => e.count === 0) ? (
            <p className="mt-4 text-sm text-muted-foreground">Nenhuma pessoa em etapa aberta.</p>
          ) : (
            <div className="mt-3 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={etapas.map((e) => ({
                    etapa: e.stage_name,
                    pessoas: e.count,
                  }))}
                  layout="vertical"
                  margin={{ left: 8, right: 16, top: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="etapa" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="pessoas" fill={COR} radius={[0, 4, 4, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {etapas.map((e) => (
              <li key={e.stage_id} className="flex flex-wrap justify-between gap-2">
                <span>{e.stage_name}</span>
                <span className="tabular-nums">
                  {e.count} · {e.value_cents > 0 ? `${reais(e.value_cents)} · ` : ""}
                  {dias(e.mediana_dias)} na etapa
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
