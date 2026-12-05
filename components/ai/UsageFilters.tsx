"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PONTOS_DE_IA } from "@/lib/ai/pontos/registro";

export interface UsageFiltersAgent {
  id: string;
  name: string;
}

interface Props {
  agents: UsageFiltersAgent[];
  initial: {
    agent_id?: string;
    invocation_kind?: string;
    from?: string;
    to?: string;
  };
}

const KIND_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "all", label: "Todas as chamadas" },
  ...PONTOS_DE_IA.map((ponto) => ({ value: ponto.id, label: ponto.rotulo })),
];

function avisoDasDatas(from: string, to: string): string | null {
  const hoje = new Date().toISOString().slice(0, 10);
  if (from && to && from > to) {
    return "A data inicial está depois da final. A busca será corrigida para um dia.";
  }
  if (to && to > hoje) {
    return "A data final está no futuro. A conta para em hoje.";
  }
  if (from && to) {
    const dias =
      Math.round(
        (Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86_400_000,
      ) + 1;
    if (dias > 90) {
      return `Esse intervalo tem ${dias.toLocaleString("pt-BR")} dias. A tela mostra no máximo 90.`;
    }
  }
  if (!from && !to) {
    return "Sem datas, a tela mostra os últimos 30 dias. O máximo de uma busca é 90.";
  }
  return null;
}

const ALL_AGENTS = "all";
const DEBOUNCE_MS = 300;

export function UsageFilters({ agents, initial }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [agentId, setAgentId] = useState<string>(initial.agent_id ?? ALL_AGENTS);
  const [kind, setKind] = useState<string>(initial.invocation_kind ?? "all");
  const [from, setFrom] = useState<string>(initial.from ?? "");
  const [to, setTo] = useState<string>(initial.to ?? "");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstRunRef = useRef(true);

  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const sp = new URLSearchParams(searchParams.toString());
      const setOrDelete = (k: string, v: string | null | undefined) => {
        if (v && v !== "all" && v !== "") sp.set(k, v);
        else sp.delete(k);
      };
      setOrDelete("agent_id", agentId);
      setOrDelete("invocation_kind", kind);
      setOrDelete("from", from);
      setOrDelete("to", to);
      const qs = sp.toString();
      router.replace(qs ? `?${qs}` : "?", { scroll: false });
    }, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId, kind, from, to]);

  const aviso = avisoDasDatas(from, to);

  return (
    <div className="flex flex-col gap-2">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Agente</Label>
        <Select value={agentId} onValueChange={setAgentId}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_AGENTS}>Todos</SelectItem>
            {agents.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Tipo de uso</Label>
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KIND_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="usage-from" className="text-xs text-muted-foreground">
          De
        </Label>
        <Input
          id="usage-from"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="usage-to" className="text-xs text-muted-foreground">
          Até
        </Label>
        <Input
          id="usage-to"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
    </div>
    {aviso && (
      <p className="text-xs text-amber-700 dark:text-amber-400" data-testid="aviso-de-datas">
        {aviso}
      </p>
    )}
    </div>
  );
}
