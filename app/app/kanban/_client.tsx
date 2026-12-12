"use client";
import { useState } from "react";
import Link from "next/link";

import { AppCard } from "@/components/ds/AppCard";
import { EmptyPipeline } from "@/components/empty";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/types";
import { Archive, CaretDown, CaretUp, Columns, DotsThree, Headset, Kanban, PencilSimple, Plus, Star } from "@/lib/ui/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useArquivarFunil,
  useCriarFunil,
  useEditarFunil,
  useGarantirFunilSuporte,
  useGravarFunilDeNovosLeads,
} from "@/hooks/pipelines/usePipelines";
import { idEfetivoDeNovosLeads } from "@/lib/leads/funil-de-nascimento";
import { NOME_FUNIL_SUPORTE } from "@/lib/pipelines/funil-suporte";
import { toast } from "sonner";

export interface FunilDaLista {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  position: number;
  is_default: boolean;
}

/**
 * O vizinho DE CIMA depois de mover o funil uma casa (`null` = primeiro da lista).
 *
 * É o que o PATCH espera: quem clica na seta sabe onde o funil vai parar, não
 * qual fração de `position` isso vira. Subir uma casa é "passar a ficar depois de
 * quem estava DUAS casas acima" — daí o `i - 2`.
 */
const FAIXAS = ["#0b1f3a", "#0f766e", "#b45309", "#1677ff", "#5b21b6", "#9f1239"] as const;

function faixaDoFunil(indice: number): string {
  return FAIXAS[indice % FAIXAS.length] ?? FAIXAS[0];
}

export function vizinhoAoMover(
  funis: FunilDaLista[],
  i: number,
  direcao: "subir" | "descer",
): string | null {
  if (direcao === "subir") return funis[i - 2]?.id ?? null;
  return funis[i + 1]?.id ?? null;
}

/**
 * A mensagem que a rota escreveu, ou uma frase honesta quando não há nenhuma.
 *
 * ⚠️ NUNCA INVENTAR TEXTO NO LUGAR DA RECUSA. As mensagens de
 * `lib/pipelines/pipeline-editing.ts` são a única coisa que explica ao dono da
 * operação POR QUE o funil não pode ser arquivado (formulário apontando para ele,
 * automação ativa, funil padrão). Trocá-las por "erro ao arquivar" transformaria
 * uma instrução acionável em um beco sem saída.
 */
const ACAO_PRIMARIA =
  "flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#1677ff] px-1 py-3 text-center text-[13px] font-semibold leading-tight !text-white";
const ACAO_SECUNDARIA =
  "flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-1 py-3 text-center text-[13px] font-semibold leading-tight text-[var(--color-text)] disabled:opacity-50";

function Selo({ children, fundo }: { children: string; fundo: string }) {
  return (
    <span
      className="inline-flex min-h-8 items-center rounded-full px-3 text-sm font-semibold !text-white"
      style={{ background: fundo }}
    >
      {children}
    </span>
  );
}

function textoDoErro(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error && e.message) return e.message;
  return "Não consegui completar essa ação. Tente de novo.";
}

export function FunisClient({
  funis: funisDoServidor,
  podeGerenciar,
  inboundPipelineId: inboundDoServidor = null,
}: {
  funis: FunilDaLista[];
  /** Espelha o `requireRole("manager")` das rotas — ver o comentário da page. */
  podeGerenciar: boolean;
  /** Funil configurado para nascimento automático. Ausente = cair no padrão. */
  inboundPipelineId?: string | null;
}) {
  /**
   * ⚠️ A LISTA VEM DO SERVIDOR E É ATUALIZADA PELO CORPO DA RESPOSTA.
   *
   * As rotas releem os funis do banco antes de responder, então aplicar o corpo
   * é mostrar o que o banco tem — sem depender de o `router.refresh()` vencer a
   * corrida contra os prefetches RSC da barra lateral (medido: numa rodada o
   * rename apareceu em 0,6s, noutra não apareceu em 7s, mesmo build). O ajuste
   * abaixo mantém as props no comando quando é o SERVIDOR que traz novidade —
   * navegação, refresh, outra aba.
   */
  const [funis, setFunis] = useState<FunilDaLista[]>(funisDoServidor);
  const [ultimoDoServidor, setUltimoDoServidor] = useState<FunilDaLista[]>(funisDoServidor);
  const [inboundPipelineId, setInboundPipelineId] = useState<string | null>(inboundDoServidor);
  const [ultimoInbound, setUltimoInbound] = useState<string | null>(inboundDoServidor);
  // Ajuste DURANTE o render, não em efeito: é o padrão do React para "a prop
  // mudou, reponha o estado" e não dispara render em cascata (o efeito
  // equivalente dispara — o compilador avisa, e com razão).
  if (funisDoServidor !== ultimoDoServidor) {
    setUltimoDoServidor(funisDoServidor);
    setFunis(funisDoServidor);
  }
  if (inboundDoServidor !== ultimoInbound) {
    setUltimoInbound(inboundDoServidor);
    setInboundPipelineId(inboundDoServidor);
  }

  const criar = useCriarFunil();
  const editar = useEditarFunil();
  const arquivar = useArquivarFunil();
  const gravarInbound = useGravarFunilDeNovosLeads();
  const garantirSuporte = useGarantirFunilSuporte();

  const [novo, setNovo] = useState<string | null>(null);
  const [renomeando, setRenomeando] = useState<{ id: string; nome: string } | null>(null);
  const [arquivando, setArquivando] = useState<{ id: string; erro: string | null } | null>(null);
  const [erro, setErro] = useState<{ id: string | null; texto: string } | null>(null);

  const ocupado =
    criar.isPending ||
    editar.isPending ||
    arquivar.isPending ||
    gravarInbound.isPending ||
    garantirSuporte.isPending;

  const jaTemSuporte = funis.some(
    (f) => f.name.trim().toLowerCase() === NOME_FUNIL_SUPORTE.toLowerCase(),
  );

  const efetivoDeNovos = idEfetivoDeNovosLeads(funis, inboundPipelineId);

  function gravarFunilDeNovosLeads(id: string) {
    if (!id || id === efetivoDeNovos) return;
    setErro(null);
    gravarInbound.mutate(id, {
      onSuccess: (r) => {
        setInboundPipelineId(r.data.inbound_pipeline_id ?? id);
      },
      onError: (e) => setErro({ id: null, texto: textoDoErro(e) }),
    });
  }

  function criarFunil() {
    const nome = (novo ?? "").trim();
    if (!nome) return;
    setErro(null);
    criar.mutate(nome, {
      onSuccess: (r) => {
        setFunis(r.data.pipelines);
        setNovo(null);
      },
      onError: (e) => setErro({ id: null, texto: textoDoErro(e) }),
    });
  }

  function aplicar(id: string, patch: Parameters<typeof editar.mutate>[0]["patch"]) {
    setErro(null);
    editar.mutate(
      { id, patch },
      {
        onSuccess: (r) => {
          setFunis(r.data.pipelines);
          setRenomeando(null);
        },
        onError: (e) => setErro({ id, texto: textoDoErro(e) }),
      },
    );
  }

  function pedirArquivamento(id: string, definitivo: boolean) {
    setErro(null);
    arquivar.mutate(
      { id, definitivo },
      {
        onSuccess: (r) => {
          setFunis(r.data.pipelines);
          setArquivando(null);
        },
        // A recusa fica NO PAINEL, não numa faixa longe do botão: ela é a
        // resposta à pergunta que o usuário acabou de fazer.
        onError: (e) => setArquivando({ id, erro: textoDoErro(e) }),
      },
    );
  }

  const formularioDeCriacao = novo !== null && (
    <AppCard className="flex flex-col gap-3 sm:flex-row sm:items-center" testid="form-novo-funil">
      <Input
        autoFocus
        value={novo}
        onChange={(e) => setNovo(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") criarFunil();
          if (e.key === "Escape") setNovo(null);
        }}
        placeholder="Nome do funil — ex.: Consultas, Obras, Matrículas"
        aria-label="Nome do novo funil"
        data-testid="nome-do-novo-funil"
        disabled={ocupado}
      />
      <div className="flex gap-2">
        <Button onClick={criarFunil} disabled={ocupado || !novo.trim()} data-testid="confirmar-novo-funil">
          Criar funil
        </Button>
        <Button variant="ghost" onClick={() => setNovo(null)} disabled={ocupado}>
          Cancelar
        </Button>
      </div>
    </AppCard>
  );

  if (funis.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        {formularioDeCriacao}
        {novo === null && (
          // ⚠️ O BOTÃO CRIA AQUI MESMO. O texto anterior mandava "Ir para
          // Configurações", e lá a tela de funis mandava de volta para o quadro:
          // pingue-pongue fechado, com o usuário procurando um botão que não
          // existia em lugar nenhum. Este é o estado de toda instalação em que o
          // gatilho de seed não rodou.
          <EmptyPipeline
            primary={
              podeGerenciar
                ? { label: "Criar meu primeiro funil", onClick: () => setNovo("") }
                : undefined
            }
          />
        )}
        {erro && (
          <p className="text-sm text-destructive" data-testid="erro-geral">
            {erro.texto}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {podeGerenciar && (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {novo === null ? (
            <>
              {!jaTemSuporte ? (
                <Button
                  variant="outline"
                  disabled={ocupado}
                  data-testid="criar-funil-suporte"
                  className="w-full sm:w-auto"
                  onClick={() => {
                    setErro(null);
                    garantirSuporte.mutate(undefined, {
                      onSuccess: (r) => {
                        toast.success(
                          r.data.created
                            ? "Funil Suporte criado."
                            : "Funil Suporte já existia.",
                        );
                      },
                      onError: (e) => setErro({ id: null, texto: textoDoErro(e) }),
                    });
                  }}
                >
                  <Headset size={16} className="mr-2" aria-hidden /> Criar funil de Suporte
                </Button>
              ) : null}
              <Button onClick={() => setNovo("")} disabled={ocupado} data-testid="novo-funil" className="w-full sm:w-auto">
                <Plus size={16} className="mr-2" aria-hidden /> Novo funil
              </Button>
            </>
          ) : null}
        </div>
      )}

      {formularioDeCriacao}

      {podeGerenciar && funis.length > 1 && (
        <AppCard className="space-y-1.5 py-3" testid="funil-de-novos-leads">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label htmlFor="funil-de-novos-leads" className="shrink-0 text-sm font-medium">
              Novos leads entram em
            </label>
            <select
              id="funil-de-novos-leads"
              className="flex h-9 w-full max-w-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-sm"
              value={efetivoDeNovos ?? ""}
              disabled={ocupado}
              onChange={(e) => gravarFunilDeNovosLeads(e.target.value)}
              data-testid="funil-de-novos-leads-select"
            >
              {funis.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            Quando uma nova conversa gerar uma oportunidade automaticamente, ela será criada neste
            funil.
          </p>
        </AppCard>
      )}

      {erro?.id === null && (
        <p className="text-sm text-destructive" data-testid="erro-geral">
          {erro.texto}
        </p>
      )}

      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {funis.map((funil, i) => {
          const renomeandoAqui = renomeando?.id === funil.id ? renomeando : null;
          const arquivandoAqui = arquivando?.id === funil.id ? arquivando : null;
          const erroDaLinha = erro?.id === funil.id ? erro.texto : null;
          const faixa = faixaDoFunil(i);

          return (
            <li key={funil.id} data-testid={`funil-${funil.id}`}>
              <article className="flex h-full flex-col overflow-hidden rounded-2xl bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm ring-1 ring-[var(--color-border)]">
              <div className="h-2" style={{ background: faixa }} aria-hidden />
              <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="flex items-start gap-2">
                {podeGerenciar && (
                  <div className="flex shrink-0 flex-wrap gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Subir «${funil.name}» na lista`}
                      data-testid={`subir-${funil.id}`}
                      disabled={ocupado || i === 0}
                      onClick={() => aplicar(funil.id, { depois_de: vizinhoAoMover(funis, i, "subir") })}
                    >
                      <CaretUp size={16} aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Descer «${funil.name}» na lista`}
                      data-testid={`descer-${funil.id}`}
                      disabled={ocupado || i === funis.length - 1}
                      onClick={() => aplicar(funil.id, { depois_de: vizinhoAoMover(funis, i, "descer") })}
                    >
                      <CaretDown size={16} aria-hidden />
                    </Button>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  {renomeandoAqui ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        autoFocus
                        value={renomeandoAqui.nome}
                        onChange={(e) => setRenomeando({ id: funil.id, nome: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") aplicar(funil.id, { name: renomeandoAqui.nome });
                          if (e.key === "Escape") setRenomeando(null);
                        }}
                        aria-label={`Novo nome de «${funil.name}»`}
                        data-testid={`nome-${funil.id}`}
                        disabled={ocupado}
                      />
                      <Button
                        size="sm"
                        onClick={() => aplicar(funil.id, { name: renomeandoAqui.nome })}
                        disabled={ocupado || !renomeandoAqui.nome.trim()}
                        data-testid={`salvar-nome-${funil.id}`}
                      >
                        Salvar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setRenomeando(null)} disabled={ocupado}>
                        Cancelar
                      </Button>
                    </div>
                  ) : (
                    <div className="flex min-w-0 flex-col gap-2">
                        <span className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`padrao-${funil.id}`}
                            aria-pressed={funil.is_default}
                            aria-label={
                              funil.is_default
                                ? `${funil.name} é o funil padrão`
                                : `Marcar ${funil.name} como funil padrão`
                            }
                            title={
                              funil.is_default
                                ? "Este é o funil padrão. O sistema usa ele quando não há outro destino."
                                : "Marcar como funil padrão"
                            }
                            disabled={!podeGerenciar || funil.is_default || ocupado}
                            onClick={() => aplicar(funil.id, { is_default: true })}
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white ring-1 ring-black/30 disabled:cursor-default disabled:opacity-100"
                          >
                            <Star
                              size={22}
                              weight={funil.is_default ? "fill" : "bold"}
                              className={funil.is_default ? "text-[#eab308]" : "text-black"}
                              aria-hidden
                            />
                          </button>
                          <span className="text-lg font-semibold text-[var(--color-text)]">
                            {funil.name}
                          </span>
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                          {funil.is_default && (
                            <Selo fundo="#b45309">Padrão</Selo>
                          )}
                          {funis.length > 1 && efetivoDeNovos === funil.id && (
                            <Selo fundo="#0f766e">Novos contatos</Selo>
                          )}
                        </span>
                        {funil.description ? (
                          <span className="text-sm text-[var(--color-text-muted)]">{funil.description}</span>
                        ) : (
                          <span className="text-sm text-[var(--color-text-muted)]">
                            Quadro deste processo.
                          </span>
                        )}
                    </div>
                  )}
                </div>

                {podeGerenciar && !renomeandoAqui && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 shrink-0"
                        disabled={ocupado}
                        aria-label={`Mais ações de ${funil.name}`}
                        data-testid={`menu-${funil.id}`}
                      >
                        <DotsThree size={16} weight="bold" aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        data-testid={`arquivar-${funil.id}`}
                        onSelect={() => {
                          setErro(null);
                          setArquivando({ id: funil.id, erro: null });
                        }}
                      >
                        <Archive size={16} className="mr-2" aria-hidden /> Arquivar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>

              <div className="mt-auto grid grid-cols-3 gap-2">
                <Link
                  href={`/app/pipelines/${funil.id}`}
                  data-testid={`abrir-${funil.id}`}
                  className={ACAO_PRIMARIA}
                >
                  <Kanban size={22} weight="duotone" className="!text-white" aria-hidden />
                  Abrir quadro
                </Link>
                {podeGerenciar ? (
                  <Link
                    href={`/app/settings/tenant/pipelines#etapas-${funil.id}`}
                    data-testid={`colunas-${funil.id}`}
                    className={ACAO_SECUNDARIA}
                  >
                    <Columns size={22} weight="duotone" className="text-[#1677ff]" aria-hidden />
                    Mudar colunas
                  </Link>
                ) : (
                  <span aria-hidden />
                )}
                {podeGerenciar && !renomeandoAqui ? (
                  <button
                    type="button"
                    data-testid={`renomear-${funil.id}`}
                    disabled={ocupado}
                    onClick={() => setRenomeando({ id: funil.id, nome: funil.name })}
                    className={ACAO_SECUNDARIA}
                  >
                    <PencilSimple size={22} weight="duotone" className="text-[#1677ff]" aria-hidden />
                    Renomear
                  </button>
                ) : (
                  <span aria-hidden />
                )}
              </div>

              {erroDaLinha && (
                <p className="text-sm leading-relaxed text-destructive" data-testid={`erro-${funil.id}`}>
                  {erroDaLinha}
                </p>
              )}

              {arquivandoAqui && (
                <AppCard className="space-y-3" testid={`arquivar-painel-${funil.id}`}>
                  {arquivandoAqui.erro ? (
                    // A recusa da rota, INTEIRA: é ela que diz qual formulário ou
                    // automação está no caminho, e o que fazer antes de tentar de novo.
                    <p className="text-sm leading-relaxed" data-testid={`arquivar-erro-${funil.id}`}>
                      {arquivandoAqui.erro}
                    </p>
                  ) : (
                    <p className="text-sm leading-relaxed">
                      Arquivar «{funil.name}»? Ele sai desta lista e para de receber negócio novo. O
                      histórico continua guardado, e nada é apagado.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => pedirArquivamento(funil.id, false)}
                      disabled={ocupado}
                      data-testid={`arquivar-confirmar-${funil.id}`}
                    >
                      Arquivar
                    </Button>
                    {/* Excluir de vez só passa no funil que NUNCA recebeu negócio.
                        A tela não sabe disso antes de perguntar — e não precisa
                        saber: a rota recusa explicando, e a explicação aparece
                        aqui mesmo. Fazer a tela adivinhar exigiria uma segunda
                        contagem, que discordaria da do servidor. */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => pedirArquivamento(funil.id, true)}
                      disabled={ocupado}
                      data-testid={`excluir-${funil.id}`}
                    >
                      Excluir de vez
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setArquivando(null)} disabled={ocupado}>
                      Cancelar
                    </Button>
                  </div>
                </AppCard>
              )}
              </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
