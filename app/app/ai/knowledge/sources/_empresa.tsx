"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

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
import { BookOpen, ChatCircle, FileText, ListChecks, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const ABAS = [
  {
    id: "documentos",
    label: "Documentos",
    cor: "#b45309",
    ajuda: "Manda o arquivo: PDF, Word ou foto. O sistema lê. Regra escrita à mão fica em Texto rápido, não aqui.",
    icon: FileText,
    testid: "aba-conhecimento-documentos",
  },
  {
    id: "texto",
    label: "Texto rápido",
    cor: "#1677ff",
    ajuda: "Uma regra ou um preço, sem arquivo. Escolha o assunto, escreva e salve. Isso não manda mensagem para cliente.",
    icon: PencilSimple,
    testid: "aba-conhecimento-texto",
  },
  {
    id: "colecoes",
    label: "Coleções",
    cor: "#0f766e",
    ajuda: "Pasta. Serve quando um assistente deve ler só uma parte. Com um assistente só, pode deixar para depois.",
    icon: BookOpen,
    testid: "aba-conhecimento-colecoes",
  },
  {
    id: "fontes",
    label: "Fontes",
    cor: "#0b1f3a",
    ajuda: "A lista de tudo que entrou. Pronto já pode ser consultado. Lendo ainda não. Erro pede outro envio.",
    icon: ListChecks,
    testid: "aba-conhecimento-fontes",
  },
  {
    id: "testar",
    label: "Testar",
    cor: "#5b21b6",
    ajuda: "Pergunte como o cliente perguntaria. A resposta tem de sair do material. Se inventar, a leitura ainda não terminou.",
    icon: ChatCircle,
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

  const abaAtual = ABAS.find((a) => a.id === aba) ?? ABAS[0];
  const corDoPasso = {
    feito: "#0f766e",
    agora: "#1677ff",
    erro: "#9f1239",
    espera: "",
  } as const;

  return (
    <div className="space-y-4">
      <section data-testid="caminho-do-conhecimento">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-[var(--color-text)]">O caminho</p>
          <p className="text-xs text-[var(--color-text-muted)]" data-testid="resumo-do-conhecimento">
            {fraseDoResumo(resumo)}
          </p>
        </div>
        <ol className="mt-2 grid gap-2 sm:grid-cols-3">
          {passos.map((passo) => {
            const cor = corDoPasso[passo.estado];
            const quieto = passo.estado === "espera";
            return (
              <li key={passo.n}>
                <button
                  type="button"
                  onClick={() => setAba(passo.aba)}
                  style={quieto ? undefined : { background: cor }}
                  className={cn(
                    "flex h-full w-full items-start gap-2 rounded-2xl px-3 py-2.5 text-left",
                    quieto
                      ? "bg-[var(--color-surface)] text-[var(--color-text)] ring-1 ring-[var(--color-border)]"
                      : "!text-white",
                  )}
                >
                  <span className={cn("text-xs font-semibold tabular-nums", quieto ? "text-[var(--color-text-muted)]" : "!text-white")}>
                    {passo.n}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-semibold", quieto ? "text-[var(--color-text)]" : "!text-white")}>
                      {passo.titulo}
                    </span>
                    <span className={cn("mt-0.5 block text-xs leading-snug", quieto ? "text-[var(--color-text-muted)]" : "!text-white/85")}>
                      {passo.detalhe}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
      {vazio ? (
        <div
          data-testid="proximo-passo"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#b45309] px-4 py-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold !text-white">Os assistentes ainda não conhecem a empresa</p>
            <p className="text-sm !text-white/90">
              Envie um arquivo ou escreva um texto. Sem isso, a resposta pode sair inventada.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAba("documentos")}
            className="rounded-xl !bg-white px-3 py-2 text-sm font-semibold !text-[#0b1f3a]"
          >
            Adicionar material
          </button>
        </div>
      ) : null}
      <div role="tablist" aria-label="Áreas do conhecimento" className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        {ABAS.map((a) => {
          const ligada = aba === a.id;
          const Icone = a.icon;
          return (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={ligada}
              data-testid={a.testid}
              onClick={() => setAba(a.id)}
              style={ligada ? { background: a.cor } : { boxShadow: `inset 0 0 0 2px ${a.cor}` }}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-left",
                ligada ? "!text-white" : "bg-[var(--color-surface)] text-[var(--color-text)]",
              )}
            >
              <Icone size={18} weight="bold" className={ligada ? "!text-white" : undefined} style={ligada ? undefined : { color: a.cor }} aria-hidden />
              <span className="text-sm font-semibold">{a.label}</span>
            </button>
          );
        })}
      </div>
      <p
        data-testid="ajuda-da-aba"
        className="rounded-2xl px-4 py-3 text-sm leading-6 !text-white"
        style={{ background: abaAtual.cor }}
      >
        <span className="font-semibold">{abaAtual.label}. </span>
        {abaAtual.ajuda}
      </p>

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
