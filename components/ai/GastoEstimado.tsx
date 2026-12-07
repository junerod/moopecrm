"use client";

import { useMemo, useState } from "react";

import { costCents } from "@/lib/agent-engine/edge/llm/pricing";
import type { UsagePayload } from "@/lib/ai/usage/aggregate";
import { projetarMes, textoDoAlerta, type ModoDeAlerta } from "@/lib/ai/usage/projecao";
import { formatCentsUSD } from "@/lib/money";
import { Input } from "@/components/ui/input";

const MODELOS = [
  { id: "claude-sonnet-5", rotulo: "Sonnet 5 — a conversa" },
  { id: "claude-sonnet-4-6", rotulo: "Sonnet 4.6 — a conversa" },
  { id: "claude-haiku-4-5", rotulo: "Haiku — o registro" },
] as const;

function formatTokens(n: number): string {
  return n.toLocaleString("pt-BR");
}

export function GastoEstimado({
  payload,
  orcamento,
  agora = new Date(),
}: {
  payload: UsagePayload;
  orcamento: { tetoCents: number; limiarPct: number; modo: ModoDeAlerta };
  agora?: Date;
}) {
  const projecao = projetarMes(payload.series.cost_cents, agora);
  const alerta = textoDoAlerta({
    projecao,
    tetoCents: orcamento.tetoCents,
    limiarPct: orcamento.limiarPct,
    modo: orcamento.modo,
    semPreco: payload.totals.sem_preco,
  });
  const tom =
    alerta.nivel === "alto"
      ? "border-destructive/40 bg-destructive/10"
      : alerta.nivel === "atencao"
        ? "border-amber-500/40 bg-amber-500/10"
        : "border-border bg-card";

  return (
    <div className="flex flex-col gap-4">
      <section className={`rounded-lg border p-4 ${tom}`} data-testid="alerta-de-gasto">
        <h2 className="text-sm font-medium">{alerta.titulo}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{alerta.corpo}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Ritmo de {formatCentsUSD(projecao.ritmoDiaCents)} por dia, medido em{" "}
          {projecao.diasMedidos.toLocaleString("pt-BR")} dias deste mês.
        </p>
      </section>

      {payload.por_modelo.length > 0 && (
        <section className="rounded-lg border bg-card p-4" data-testid="gasto-por-modelo">
          <h2 className="text-sm font-medium">Por modelo</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Qualquer provedor e qualquer modelo que tenha passado pelo CRM.
            A linha maior é onde o dinheiro se concentrou.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Modelo</th>
                  <th className="py-2 pr-3 font-medium">Vezes</th>
                  <th className="py-2 pr-3 font-medium">Entrada</th>
                  <th className="py-2 pr-3 font-medium">Saída</th>
                  <th className="py-2 pr-3 font-medium">Cache</th>
                  <th className="py-2 font-medium">Custo</th>
                </tr>
              </thead>
              <tbody>
                {payload.por_modelo.map((linha) => (
                  <tr key={`${linha.provider}:${linha.model}`} className="border-t">
                    <td className="py-2 pr-3">
                      <span className="block">{linha.model}</span>
                      <span className="text-xs text-muted-foreground">{linha.provider}</span>
                    </td>
                    <td className="py-2 pr-3">{linha.chamadas.toLocaleString("pt-BR")}</td>
                    <td className="py-2 pr-3">{formatTokens(linha.input_tokens)}</td>
                    <td className="py-2 pr-3">{formatTokens(linha.output_tokens)}</td>
                    <td className="py-2 pr-3">{formatTokens(linha.cache_read_tokens)}</td>
                    <td className="py-2">
                      {formatCentsUSD(linha.cost_cents)}
                      {linha.sem_preco > 0 ? ` (${linha.sem_preco} sem preço)` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {payload.por_chamada.length > 0 && (
        <section className="rounded-lg border bg-card p-4">
          <h2 className="text-sm font-medium">Onde o dinheiro foi</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Cada linha é um tipo de chamada. A frase que o cliente lê e o registro
            do atendimento aparecem separados.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Chamada</th>
                  <th className="py-2 pr-3 font-medium">Vezes</th>
                  <th className="py-2 pr-3 font-medium">Entrada</th>
                  <th className="py-2 pr-3 font-medium">Saída</th>
                  <th className="py-2 font-medium">Custo</th>
                </tr>
              </thead>
              <tbody>
                {payload.por_chamada.map((linha) => (
                  <tr key={linha.purpose} className="border-t">
                    <td className="py-2 pr-3">{linha.rotulo}</td>
                    <td className="py-2 pr-3">{linha.chamadas.toLocaleString("pt-BR")}</td>
                    <td className="py-2 pr-3">{formatTokens(linha.input_tokens)}</td>
                    <td className="py-2 pr-3">{formatTokens(linha.output_tokens)}</td>
                    <td className="py-2">
                      {formatCentsUSD(linha.cost_cents)}
                      {linha.sem_preco > 0 ? ` (${linha.sem_preco} sem preço)` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Calculadora />
    </div>
  );
}

function Calculadora() {
  const [chamadas, setChamadas] = useState(100);
  const [entrada, setEntrada] = useState(8000);
  const [saida, setSaida] = useState(400);
  const [modelo, setModelo] = useState<(typeof MODELOS)[number]["id"]>("claude-sonnet-5");

  const conta = useMemo(() => {
    const vezes = Number.isFinite(chamadas) ? Math.max(0, chamadas) : 0;
    const uma = costCents(modelo, {
      inputTokens: Number.isFinite(entrada) ? Math.max(0, entrada) : 0,
      outputTokens: Number.isFinite(saida) ? Math.max(0, saida) : 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    });
    if (uma == null) return null;
    return { uma, mes: uma * vezes * 30 };
  }, [chamadas, entrada, saida, modelo]);

  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="text-sm font-medium">Calculadora</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Estima um mês inteiro sem cache. A entrada que se repete e já está em cache
        custa cerca de um décimo desse valor.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs text-muted-foreground">
          Chamadas por dia
          <Input
            className="mt-1"
            type="number"
            min={0}
            value={chamadas}
            onChange={(e) => setChamadas(Number(e.target.value))}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Tokens de entrada
          <Input
            className="mt-1"
            type="number"
            min={0}
            value={entrada}
            onChange={(e) => setEntrada(Number(e.target.value))}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Tokens de saída
          <Input
            className="mt-1"
            type="number"
            min={0}
            value={saida}
            onChange={(e) => setSaida(Number(e.target.value))}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Modelo
          <select
            className="mt-1 flex h-10 w-full rounded-sm border border-border bg-bg px-4 text-sm text-text"
            value={modelo}
            onChange={(e) => setModelo(e.target.value as (typeof MODELOS)[number]["id"])}
          >
            {MODELOS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.rotulo}
              </option>
            ))}
          </select>
        </label>
      </div>
      {conta && (
        <p className="mt-3 text-sm" data-testid="resultado-da-calculadora">
          Uma chamada sai por {formatCentsUSD(conta.uma)}. {chamadas.toLocaleString("pt-BR")}{" "}
          por dia fecham o mês em {formatCentsUSD(conta.mes)}.
        </p>
      )}
    </section>
  );
}
