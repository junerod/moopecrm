"use client";

/**
 * A tela de execuções de IA.
 *
 * Abre pelo RESUMO, não pela lista. A pergunta que traz alguém aqui é "está
 * tudo bem?", e obrigar a ler cem linhas para descobrir isso é como um painel
 * de log para de ser aberto. A lista completa fica logo abaixo, para quem já
 * sabe o que procura.
 *
 * Cada falha mostra três coisas, nesta ordem: o que o CLIENTE viu acontecer, o
 * que fazer a respeito, e só então a mensagem crua do provedor. A ordem é a
 * decisão de desenho mais importante aqui — invertê-la faz a tela abrir com
 * jargão e devolve ao operador o trabalho de adivinhação que ela veio acabar.
 */
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * O MESMO formato da tela de Uso — as duas leem `llm_calls.cost_cents`, que é
 * centavo de DÓLAR (`pricing.ts` cota o provedor em USD).
 */
const usd = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "USD",
  // 4 casas porque uma execução isolada custa fração de centavo, e arredondar
  // para 2 mostraria "R$ 0,00" para todas elas — o zero que não é zero.
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

interface Execucao {
  id: string;
  purpose: string;
  pontoRotulo: string;
  provider: string;
  model: string;
  status: string;
  error_code: string | null;
  error_message: string | null;
  http_status: number | null;
  consequencia: string | null;
  oQueFazer: string | null;
  porQueEsteModelo: string | null;
  input_tokens: number;
  output_tokens: number;
  cost_cents: number | null;
  latency_ms: number | null;
  created_at: string;
}

interface Resumo {
  total: number;
  erros: number;
  porCodigo: Array<{ codigo: string; quantas: number; oQueFazer: string | null }>;
}

type EstadoDoPulso = "atendendo" | "em_espera" | "mudo" | "canal_fora";

interface Pulso {
  estado: EstadoDoPulso;
  titulo: string;
  detalhe: string;
  oQueFazer: string | null;
  ultimaAoVivo: string | null;
  ultimoTurno: string | null;
  semTurno: number;
  historicoSemTurno: number;
}

function quando(iso: string | null): string {
  if (!iso) return "ainda não";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "ainda não";
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const TOM_DO_PULSO: Record<EstadoDoPulso, string> = {
  atendendo: "border-emerald-600/40 bg-emerald-500/5",
  em_espera: "border-sky-500/30 bg-sky-500/5",
  mudo: "border-amber-500/50 bg-amber-500/5",
  canal_fora: "border-destructive/40 bg-destructive/5",
};

const ESTADOS: Array<{ id: EstadoDoPulso; nome: string; tom: string; texto: string }> = [
  {
    id: "atendendo",
    nome: "Atendendo",
    tom: "border-emerald-600/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100",
    texto: "O assistente foi chamado faz pouco e não há mensagem esperando.",
  },
  {
    id: "em_espera",
    nome: "Em espera",
    tom: "border-sky-500/40 bg-sky-500/10 text-sky-950 dark:text-sky-100",
    texto: "Ninguém escreveu por um caminho que chame o assistente. Não é falha.",
  },
  {
    id: "mudo",
    nome: "Mudo",
    tom: "border-amber-500/50 bg-amber-500/15 text-amber-950 dark:text-amber-100",
    texto: "Tem mensagem na fila há mais de 10 minutos e o assistente não foi chamado.",
  },
  {
    id: "canal_fora",
    nome: "WhatsApp fora",
    tom: "border-destructive/40 bg-destructive/10 text-destructive",
    texto: "O número não está no ar. Sem isso, mensagem nova não chega.",
  },
];

export function ExecucoesDeIa() {
  const [execucoes, setExecucoes] = useState<Execucao[] | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [soErros, setSoErros] = useState(false);
  const [pulso, setPulso] = useState<Pulso | null>(null);

  const carregar = useCallback(async () => {
    // Mesmo tratamento do painel de provedores, e pela mesma razão medida lá:
    // sem ele, uma resposta não-JSON prende a tela em "Carregando…" sem nada
    // explicando — a falha muda que estas telas existem para acabar.
    try {
      const res = await fetch(`/api/v1/ai/runs${soErros ? "?status=erro" : ""}`);
      const texto = await res.text();
      let json: { data?: { execucoes: Execucao[]; resumo: Resumo }; error?: { message?: string } };
      try {
        json = JSON.parse(texto);
      } catch {
        setErro(`resposta inesperada do servidor (${res.status}): ${texto.slice(0, 200)}`);
        return;
      }
      if (!res.ok) {
        setErro(json?.error?.message ?? `não consegui carregar (${res.status})`);
        return;
      }
      setErro(null);
      setExecucoes(json.data!.execucoes);
      setResumo(json.data!.resumo);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "não consegui falar com o servidor");
    }
  }, [soErros]);

  const carregarPulso = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/ai/pulso");
      const texto = await res.text();
      const json = JSON.parse(texto) as { data?: Pulso };
      if (res.ok && json.data) setPulso(json.data);
    } catch {
      // A lista de execuções continua útil se o pulso não vier.
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    void carregarPulso();
    const id = window.setInterval(() => void carregarPulso(), 20000);
    return () => window.clearInterval(id);
  }, [carregarPulso]);

  if (erro) {
    return (
      <div className="p-6">
        <Card className="border-destructive/40 p-6">
          <h2 className="font-medium">Não consegui carregar as execuções</h2>
          <p className="mt-2 text-sm text-muted-foreground">{erro}</p>
          <Button className="mt-4" variant="outline" onClick={() => void carregar()}>
            Tentar de novo
          </Button>
        </Card>
      </div>
    );
  }

  if (!execucoes || !resumo) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando…</div>;
  }

  const fatos = [
    {
      rotulo: "Última mensagem ao vivo",
      valor: quando(pulso?.ultimaAoVivo ?? null),
      tom: "border-sky-500/40 bg-sky-500/10",
      paraQueServe: "Alguém escreveu no WhatsApp e o aviso chegou na hora.",
      detalhe:
        "Não conta mensagem puxada do histórico do celular. Essa entra na conversa e não pede resposta.",
    },
    {
      rotulo: "Último turno do assistente",
      valor: quando(pulso?.ultimoTurno ?? null),
      tom: "border-violet-500/40 bg-violet-500/10",
      paraQueServe: "A última vez em que o assistente foi chamado para ler e responder.",
      detalhe:
        "Turno é essa chamada. Ainda não quer dizer que, nesta conta, ele nunca chegou a ser chamado.",
    },
    {
      rotulo: "Na fila sem turno",
      valor: pulso ? String(pulso.semTurno) : "—",
      tom: "border-amber-500/40 bg-amber-500/10",
      paraQueServe: "Mensagens já guardadas que ainda não tiveram um turno.",
      detalhe:
        "Um número grande costuma ser histórico do aparelho. Reconectar o WhatsApp não faz o assistente responder essa fila.",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-5 sm:max-w-5xl sm:px-6 sm:py-6" data-testid="execucoes-de-ia">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Execuções de IA</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Agora diz se o assistente está sendo chamado. Execuções mostra o que ele fez quando foi.
        </p>
      </header>

      <Tabs defaultValue="agora">
        <TabsList className="grid h-11 w-full grid-cols-2">
          <TabsTrigger value="agora" className="h-9">Agora</TabsTrigger>
          <TabsTrigger value="execucoes" className="h-9">Execuções</TabsTrigger>
        </TabsList>

        <TabsContent value="agora" className="mt-4">
          <Card
            className={`p-4 ${pulso ? TOM_DO_PULSO[pulso.estado] : ""}`}
            data-testid="pulso"
            data-estado={pulso?.estado ?? "carregando"}
          >
            <p className="text-base font-medium leading-snug">
              {pulso?.titulo ?? "Olhando se o assistente está sendo chamado…"}
            </p>
            {pulso && (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{pulso.detalhe}</p>
            )}
            {pulso?.oQueFazer && (
              <p className="mt-3 text-sm leading-relaxed">
                <span className="font-medium">O que fazer. </span>
                {pulso.oQueFazer}
              </p>
            )}
          </Card>

          <div className="mt-3 grid gap-3 sm:grid-cols-3" data-testid="ajuda-do-agora">
            {fatos.map((f) => (
              <article key={f.rotulo} className={`rounded-lg border p-3 ${f.tom}`}>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Para que serve
                </p>
                <h2 className="mt-1 text-sm font-medium leading-snug">{f.rotulo}</h2>
                <p className="mt-2 text-lg font-semibold tabular-nums leading-none">{f.valor}</p>
                <p className="mt-2 text-sm leading-relaxed">{f.paraQueServe}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.detalhe}</p>
              </article>
            ))}
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="legenda-do-pulso">
            {ESTADOS.map((estado) => {
              const atual = pulso?.estado === estado.id;
              return (
                <p
                  key={estado.id}
                  className={`rounded-lg border px-3 py-2 text-sm leading-relaxed ${estado.tom} ${atual ? "ring-2 ring-foreground/20" : "opacity-80"}`}
                >
                  <span className="font-medium">{estado.nome}. </span>
                  {estado.texto}
                  {atual ? " É o estado desta conta agora." : ""}
                </p>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="execucoes" className="mt-4">
      <div className="mb-4 grid gap-2 sm:grid-cols-3" data-testid="ajuda-das-execucoes">
        <p className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-3 text-sm leading-relaxed">
          <span className="font-medium">Uma execução. </span>
          Uma vez em que a inteligência rodou: respondeu alguém, leu um texto ou falhou no meio.
        </p>
        <p className="rounded-lg border border-emerald-600/40 bg-emerald-500/10 p-3 text-sm leading-relaxed">
          <span className="font-medium">Nenhuma falha. </span>
          Conta só o que chegou a rodar. Se o assistente nem foi chamado, a aba Agora é que diz.
        </p>
        <p className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-3 text-sm leading-relaxed">
          <span className="font-medium">O valor em dólar. </span>
          É o custo daquela chamada no provedor. Não é a fatura do cliente.
        </p>
      </div>
      {/* O resumo responde "está tudo bem?" antes da lista. */}
      <Card className="mb-6 p-4" data-testid="resumo">
        {resumo.erros === 0 ? (
          <p className="text-sm">
            <span className="font-medium text-emerald-600 dark:text-emerald-500">
              Nenhuma falha
            </span>{" "}
            nas últimas {resumo.total} execuções. Isto conta o que rodou. Se o assistente
            nem foi chamado, a aba Agora é que diz.
          </p>
        ) : (
          <div>
            <p className="text-sm font-medium text-destructive" data-testid="tem-falhas">
              {resumo.erros} de {resumo.total} execuções falharam.
            </p>
            <ul className="mt-3 space-y-2">
              {resumo.porCodigo.map((c) => (
                <li key={c.codigo} className="text-sm">
                  <Badge variant="outline" className="mr-2 font-mono text-xs">
                    {c.quantas}×
                  </Badge>
                  {c.oQueFazer ?? c.codigo}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <div className="mb-3">
        <Button
          size="sm"
          variant={soErros ? "default" : "outline"}
          onClick={() => setSoErros((v) => !v)}
          data-testid="filtro-erros"
        >
          {soErros ? "Mostrando só as falhas" : "Ver só as falhas"}
        </Button>
      </div>

      {execucoes.length === 0 ? (
        <Card className="p-6 text-sm text-muted-foreground" data-testid="lista-vazia">
          {soErros
            ? "Nenhuma falha registrada."
            : "Nenhuma execução ainda. Assim que o agente atender alguém, aparece aqui."}
        </Card>
      ) : (
        <div className="space-y-2">
          {execucoes.map((e) => (
            <Card
              key={e.id}
              className={e.status === "erro" ? "border-destructive/40 p-4" : "p-4"}
              data-testid={`execucao-${e.id}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{e.pontoRotulo}</span>
                  {e.status === "erro" && (
                    <Badge variant="destructive" className="text-xs">
                      falhou
                    </Badge>
                  )}
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  {e.provider} · {e.model}
                </span>
              </div>

              {e.status === "erro" ? (
                <div className="mt-2 space-y-2 text-sm">
                  {/* 1º: o que o CLIENTE viu. */}
                  {e.consequencia && (
                    <p data-testid="consequencia">
                      <span className="font-medium">O que aconteceu:</span> {e.consequencia}
                    </p>
                  )}
                  {/* 2º: o que fazer. */}
                  {e.oQueFazer && (
                    <p className="text-muted-foreground" data-testid="o-que-fazer">
                      <span className="font-medium">O que fazer:</span> {e.oQueFazer}
                    </p>
                  )}
                  {/* 3º: só então, o texto cru — para quem for investigar. */}
                  {e.error_message && (
                    <details className="text-xs text-muted-foreground">
                      <summary className="cursor-pointer">Mensagem técnica do provedor</summary>
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words rounded bg-muted p-2">
                        {e.error_message}
                        {e.http_status ? `\n(código ${e.http_status})` : ""}
                      </pre>
                    </details>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  {e.input_tokens + e.output_tokens} tokens
                  {e.latency_ms !== null ? ` · ${e.latency_ms} ms` : ""}
                  {/* `cost_cents` está em CENTAVOS: dividir por 100 dá REAIS, e o
                      rótulo dizia "centavos" — uma execução de 25 centavos
                      aparecia como "0.2500 centavos", 100× menor que o mesmo
                      evento na tela de Uso, sem nenhuma das duas dizer qual
                      estava certa. Aqui vale o mesmo formato de lá: reais. */}
                  {e.cost_cents !== null ? ` · ${usd.format(e.cost_cents / 100)}` : ""}
                </p>
              )}

              <p className="mt-2 text-xs text-muted-foreground">
                {new Date(e.created_at).toLocaleString("pt-BR")}
                {e.porQueEsteModelo ? ` · ${e.porQueEsteModelo}` : ""}
              </p>
            </Card>
          ))}
        </div>
      )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
