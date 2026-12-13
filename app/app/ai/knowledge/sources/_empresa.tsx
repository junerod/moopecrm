"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { AppIcon } from "@/components/ds/AppIcon";
import { ProximoPasso } from "@/components/ds/ProximoPasso";
import { AdicionarConhecimento } from "@/components/negocio/AdicionarConhecimento";
import { ColecoesDaEmpresa } from "@/components/negocio/ColecoesDaEmpresa";
import { DocumentosDaEmpresa } from "@/components/negocio/DocumentosDaEmpresa";
import { FontesDaEmpresa } from "@/components/negocio/FontesDaEmpresa";
import { TestarConhecimento } from "@/components/negocio/TestarConhecimento";
import {
  sourcesQueryKey,
  useKnowledgeSources,
  type SourceRow,
} from "@/hooks/ai/useKnowledgeSources";
import { statusDoDocumento } from "@/lib/ai/knowledge/status-do-documento";
import type { TomDs } from "@/lib/design-system/tones";
import { BookOpen, ChatCircle, FileText, ListChecks, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const ABAS = [
  {
    id: "documentos",
    label: "Documentos",
    detalhe: "PDF, Word ou imagem. O sistema lê o arquivo.",
    icon: FileText,
    tone: "amber" as TomDs,
    testid: "aba-conhecimento-documentos",
  },
  {
    id: "texto",
    label: "Texto rápido",
    detalhe: "Uma regra ou um preço, escrito aqui, sem arquivo.",
    icon: PencilSimple,
    tone: "blue" as TomDs,
    testid: "aba-conhecimento-texto",
  },
  {
    id: "colecoes",
    label: "Coleções",
    detalhe: "Pastas. Cada assistente lê só as que você marcar.",
    icon: BookOpen,
    tone: "teal" as TomDs,
    testid: "aba-conhecimento-colecoes",
  },
  {
    id: "fontes",
    label: "Fontes",
    detalhe: "Tudo que entrou, com o estado: lendo, pronto ou erro.",
    icon: ListChecks,
    tone: "indigo" as TomDs,
    testid: "aba-conhecimento-fontes",
  },
  {
    id: "testar",
    label: "Testar",
    detalhe: "Faça uma pergunta e veja se a resposta saiu do material.",
    icon: ChatCircle,
    tone: "violet" as TomDs,
    testid: "aba-conhecimento-testar",
  },
] as const;

type Aba = (typeof ABAS)[number]["id"];

export function ehConhecimentoVazio(sources: SourceRow[]): boolean {
  return sources.filter((s) => s.status !== "archived" && s.is_active).length === 0;
}

export function resumoDoConhecimento(sources: SourceRow[]): {
  total: number;
  prontos: number;
  andando: number;
  erros: number;
} {
  const ativas = sources.filter((s) => s.status !== "archived" && s.is_active);
  let prontos = 0;
  let andando = 0;
  let erros = 0;
  for (const s of ativas) {
    const st = statusDoDocumento(s);
    if (st === "pronto") prontos += 1;
    else if (st === "erro" || st === "parou" || st === "ocr_necessario" || st === "vision_indisponivel") {
      erros += 1;
    } else andando += 1;
  }
  return { total: ativas.length, prontos, andando, erros };
}

function fraseDoResumo(r: ReturnType<typeof resumoDoConhecimento>): string {
  if (r.total === 0) return "Nada enviado ainda.";
  const pedacos = [
    `${r.prontos} ${r.prontos === 1 ? "pronto" : "prontos"}`,
    `${r.andando} em leitura`,
    `${r.erros} com erro`,
  ];
  return pedacos.join(" · ");
}

export function ConhecimentoDaEmpresaClient({
  agentId,
  initialSources,
  contextoAgente = null,
}: {
  agentId: string;
  initialSources: SourceRow[];
  contextoAgente?: { id: string; name: string } | null;
}) {
  const qc = useQueryClient();
  const { data: sources } = useKnowledgeSources(agentId, { initialData: initialSources });
  const [aba, setAba] = useState<Aba>("documentos");
  const [perguntaTeste, setPerguntaTeste] = useState<string>("");
  const lista = sources ?? initialSources;
  const vazio = ehConhecimentoVazio(lista);
  const resumo = resumoDoConhecimento(lista);
  const enviou = resumo.total > 0;
  const leu = resumo.prontos > 0;
  const travou = resumo.erros > 0 && resumo.andando === 0 && !leu;

  const passos: Array<{
    n: string;
    titulo: string;
    detalhe: string;
    estado: "feito" | "agora" | "espera" | "erro";
    aba: Aba;
  }> = [
    {
      n: "1",
      titulo: "Enviar",
      detalhe: enviou ? "Material já entrou." : "Arquivo ou texto.",
      estado: enviou ? "feito" : "agora",
      aba: "documentos",
    },
    {
      n: "2",
      titulo: "Leitura",
      detalhe: travou ? "Algum material falhou." : leu ? "Já dá para consultar." : enviou ? "Ainda lendo." : "Começa depois do envio.",
      estado: travou ? "erro" : leu && resumo.andando === 0 ? "feito" : enviou ? "agora" : "espera",
      aba: "fontes",
    },
    {
      n: "3",
      titulo: "Testar",
      detalhe: leu ? "Pergunte algo que está no material." : "Só depois da leitura.",
      estado: leu ? "agora" : "espera",
      aba: "testar",
    },
  ];

  return (
    <div className="space-y-4">
      <section className="rounded-[12px] bg-[var(--color-surface)] px-4 py-3 shadow-[var(--shadow-sm)] ring-1 ring-[var(--color-border)]" data-testid="caminho-do-conhecimento">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-[var(--color-text)]">O caminho</p>
          <p className="text-xs text-[var(--color-text-muted)]" data-testid="resumo-do-conhecimento">
            {fraseDoResumo(resumo)}
          </p>
        </div>
        <ol className="mt-3 grid gap-2 sm:grid-cols-3">
          {passos.map((passo) => (
            <li key={passo.n}>
              <button
                type="button"
                onClick={() => setAba(passo.aba)}
                className={cn(
                  "flex h-full w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left ring-1",
                  passo.estado === "feito" && "bg-[var(--color-success-bg)] ring-transparent",
                  passo.estado === "agora" && "bg-[var(--moope-primary-bg)] ring-[var(--moope-primary)]",
                  passo.estado === "erro" && "bg-[var(--color-error-bg)] ring-transparent",
                  passo.estado === "espera" && "bg-[var(--color-bg)] ring-[var(--color-border)]",
                )}
              >
                <span className="text-xs font-semibold tabular-nums text-[var(--color-text-muted)]">{passo.n}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--color-text)]">{passo.titulo}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-[var(--color-text-muted)]">{passo.detalhe}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      {vazio ? (
        <ProximoPasso
          titulo="Os assistentes ainda não conhecem a empresa"
          texto="Envie um arquivo ou escreva um texto. Sem isso, a resposta pode sair inventada."
          acao="Adicionar material"
          href="#conhecimento-documentos"
        />
      ) : null}
      <div
        role="tablist"
        aria-label="Áreas do conhecimento"
        className="grid grid-cols-2 gap-2 lg:grid-cols-5"
      >
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            data-testid={a.testid}
            className={cn(
              "flex h-full flex-col items-start gap-2 rounded-xl px-3 py-3 text-left ring-1",
              aba === a.id
                ? "bg-[var(--moope-primary-bg)] ring-[var(--moope-primary)]"
                : "bg-[var(--color-surface)] ring-[var(--color-border)]",
            )}
            onClick={() => setAba(a.id)}
          >
            <span className="flex items-center gap-2">
              <AppIcon icon={a.icon} tone={a.tone} size="sm" />
              <span className="text-sm font-semibold text-[var(--color-text)]">{a.label}</span>
            </span>
            <span className="text-xs font-normal leading-snug text-[var(--color-text-muted)]">{a.detalhe}</span>
          </button>
        ))}
      </div>

      {aba === "documentos" ? (
        <div id="conhecimento-documentos">
        <DocumentosDaEmpresa
          agentId={agentId}
          initialSources={initialSources}
          onTestar={(nome) => {
            setPerguntaTeste(`O que o documento ${nome} diz?`);
            setAba("testar");
          }}
        />
        </div>
      ) : null}
      {aba === "texto" ? (
        <AdicionarConhecimento
          agentId={agentId}
          onCriada={() => {
            void qc.invalidateQueries({ queryKey: sourcesQueryKey(agentId) });
          }}
        />
      ) : null}
      {aba === "colecoes" ? (
        <ColecoesDaEmpresa
          agentId={contextoAgente?.id ?? agentId}
          initialSources={initialSources}
          contextoAgente={contextoAgente}
        />
      ) : null}
      {aba === "fontes" ? (
        <FontesDaEmpresa agentId={agentId} initialSources={initialSources} />
      ) : null}
      {aba === "testar" ? (
        <TestarConhecimento agentId={agentId} perguntaInicial={perguntaTeste} />
      ) : null}
    </div>
  );
}
