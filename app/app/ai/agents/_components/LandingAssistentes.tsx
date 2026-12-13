"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { ProximoPasso } from "@/components/ds/ProximoPasso";
import { StatusBadge } from "@/components/ds/StatusBadge";
import { TestDriveDoPack } from "@/components/negocio/TestDriveDoPack";
import { Button } from "@/components/ui/button";
import { perguntaDeTeste } from "@/lib/business-packs/apresentacao";
import { resolverPack } from "@/lib/business-packs/catalogo";
import type { TomDs } from "@/lib/design-system/tones";
import {
  CalendarCheck,
  ChatCircle,
  FileText,
  Gear,
  Handshake,
  Headset,
  Key,
  Pause,
  Play,
  Plus,
  Receipt,
  Robot,
  Storefront,
  Users,
  Warning,
} from "@/lib/ui/icons";

const VISUAL: Record<string, { icon: typeof Robot; tone: TomDs }> = {
  recepcao: { icon: Headset, tone: "indigo" },
  comercial: { icon: Handshake, tone: "teal" },
  financeiro: { icon: Receipt, tone: "amber" },
  disponibilidade: { icon: CalendarCheck, tone: "cyan" },
  atendimento: { icon: ChatCircle, tone: "blue" },
  relacionamento: { icon: Users, tone: "violet" },
  documentos: { icon: FileText, tone: "indigo" },
};

function visualDo(key: string | null) {
  return (key && VISUAL[key]) || { icon: Robot, tone: "violet" as const };
}

import { pauseAgentAction } from "../_actions";

export type CardAssistente = {
  id: string;
  name: string;
  description: string;
  ativo: boolean;
  specialtyKey: string | null;
  principal: boolean;
  jaExistia: boolean;
};

type ResultadoTeste = {
  specialty_name: string;
  knowledge_hint: string;
  tool_que_seria_chamada: string | null;
  resposta: string;
  gestao_necessaria: boolean;
};

/** Ativos primeiro — quem opera quer ver o que está no ar, não caçar no meio. */
export function ordenarAssistentes(cards: CardAssistente[]): CardAssistente[] {
  return [...cards].sort((a, b) => {
    if (a.ativo !== b.ativo) return a.ativo ? -1 : 1;
    return 0;
  });
}

export function LandingAssistentes({
  packAtivo,
  packLabel,
  packId,
  cards,
  canWrite,
  semCredencialIa = false,
}: {
  packAtivo: boolean;
  packLabel: string | null;
  packId?: string | null;
  cards: CardAssistente[];
  canWrite: boolean;
  /** Nenhuma chave em Credenciais — o assistente não pensa sem isso. */
  semCredencialIa?: boolean;
}) {
  const [lista, setLista] = useState(cards);
  const [aberto, setAberto] = useState<string | null>(null);
  const [teste, setTeste] = useState<ResultadoTeste | null>(null);
  const [testando, setTestando] = useState(false);
  const [pendente, setPendente] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setLista(cards);
  }, [cards]);

  const ordenados = useMemo(() => ordenarAssistentes(lista), [lista]);
  const inativos = ordenados.filter((c) => !c.ativo);
  const primeiroInativo = inativos[0];

  async function desativar(card: CardAssistente) {
    setPendente(card.id);
    const res = await pauseAgentAction(card.id);
    setPendente(null);
    if (!res.ok) {
      toast.error(res.message ?? "Não consegui desativar.");
      return;
    }
    toast.success(`«${card.name}» desativado.`);
    startTransition(() => {
      setLista((prev) =>
        prev.map((c) => (c.id === card.id ? { ...c, ativo: false } : c)),
      );
    });
  }

  async function testar(card: CardAssistente) {
    const definition = packId ? resolverPack(packId) : null;
    const mensagem = card.specialtyKey
      ? perguntaDeTeste(definition, card.specialtyKey)
      : "Oi, preciso de ajuda.";
    setAberto(card.id);
    setTestando(true);
    setTeste(null);
    try {
      const res = await fetch("/api/v1/business-packs/test-drive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensagem }),
      });
      const json = (await res.json()) as { data?: ResultadoTeste; error?: { message?: string } };
      if (!res.ok || !json.data) {
        toast.error(json.error?.message ?? "Não consegui testar agora.");
        return;
      }
      setTeste(json.data);
    } finally {
      setTestando(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="landing-assistentes">
      <div className="overflow-hidden rounded-2xl bg-[var(--faixa)] ring-1 ring-white/15">
        <div className="px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight !text-white sm:text-2xl">Assistentes</h1>
                <p className="mt-1 max-w-xl text-sm leading-snug !text-white/80">
                  Quem responde o cliente. O menu 1, 2, 3 fica em{" "}
                  <Link href="/app/ai/followups" className="font-medium !text-white underline underline-offset-2">
                    Bots
                  </Link>
                  .
                </p>
                {packAtivo && packLabel ? (
                  <p
                    className="mt-3 inline-flex rounded-full bg-[#0f766e] px-2.5 py-0.5 text-xs font-medium !text-white"
                    data-testid="pack-locadora-banner"
                  >
                    Pack ativo: {packLabel}
                    {cards.filter((c) => c.specialtyKey).length
                      ? ` · ${cards.filter((c) => c.specialtyKey).length} prontos`
                      : ""}
                  </p>
                ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AjudaDaTela
                tom="faixa"
                testid="ajuda-assistentes"
                titulo="O que é um assistente"
                texto="Ativo responde o cliente. Inativo existe, mas não fala. Publicar liga. Desativar pausa sem apagar."
                passos={[
                  "Criar assistente pede o jeito de falar e o que ele sabe.",
                  "O selo verde é quem está no ar. O âmbar está pausado.",
                  "Configurar abre o texto, o conhecimento e a publicação.",
                  "O menu 1, 2, 3 do WhatsApp não mora aqui: fica em Bots.",
                ]}
                capitulo="agente"
              />
              {canWrite ? (
                <Button asChild size="sm" className="!bg-[#1677ff] !text-white">
                  <Link href="/app/ai/agents/simples" data-testid="criar-assistente">
                    <Plus size={14} aria-hidden />
                    Criar assistente
                  </Link>
                </Button>
              ) : null}
              <Button asChild size="sm" variant="outline" className="!bg-white !text-[#0b1f3a]">
                <Link href="/app/modelos-prontos" data-testid="ir-modelos-prontos">
                  <Storefront size={14} aria-hidden />
                  Modelos prontos
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {semCredencialIa ? (
        <div
          role="alert"
          data-testid="aviso-sem-credencial-ia"
          className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/15 via-amber-500/5 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-800 dark:text-amber-300">
              <Warning size={22} weight="duotone" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                Falta a chave da inteligência artificial
              </p>
              <p className="mt-1 text-sm leading-relaxed text-amber-900/80 dark:text-amber-100/75">
                Sem uma chave (OpenAI, Anthropic ou Google), o assistente não
                consegue pensar nem responder no WhatsApp. Cadastre em um
                minuto — é só colar a API key.
              </p>
            </div>
          </div>
          <Button asChild className="shrink-0 bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500">
            <Link href="/app/ai/credentials" data-testid="ir-credenciais-ia">
              <Key size={16} aria-hidden className="mr-1.5" />
              Cadastrar chave de IA
            </Link>
          </Button>
        </div>
      ) : null}

      {cards.length === 0 && canWrite ? (
        <ProximoPasso
          titulo="Nenhum assistente ainda"
          texto="Crie um assistente para atender conversas com o que a empresa já sabe."
          acao="Criar assistente"
          href="/app/ai/agents/simples"
        />
      ) : null}
      {primeiroInativo ? (
        <ProximoPasso
          titulo="Estes assistentes ainda não atendem clientes"
          texto={
            inativos.length === 1
              ? "Publique para ele começar a responder."
              : `${inativos.length} não estão atendendo. Publique o que quiser ligar.`
          }
          acao="Publicar"
          href={`/app/ai/agents/${primeiroInativo.id}`}
        />
      ) : null}

      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2" data-testid="meus-assistentes">
        {ordenados.map((card) => {
          const visual = visualDo(card.specialtyKey);
          const pausado = !card.ativo;
          return (
            <li key={card.id} data-testid={`card-assistente-${card.specialtyKey ?? card.id}`} className="min-w-0">
              <AppCard className="flex h-full flex-col" hover>
                <div className="flex items-start gap-3">
                  <AppIcon icon={visual.icon} tone={card.ativo ? visual.tone : "amber"} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--color-text)]">{card.name}</p>
                      <StatusBadge
                        tone={card.ativo ? "green" : "amber"}
                        data-testid={`assistente-status-${card.id}`}
                      >
                        {card.ativo ? "Ativo" : "Inativo"}
                      </StatusBadge>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[var(--color-text-muted)]">
                      {card.description}
                    </p>
                    {card.principal || card.jaExistia ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {card.principal ? (
                          <StatusBadge tone="violet" data-testid="assistente-principal" title="Recebe primeiro o atendimento">
                            Principal
                          </StatusBadge>
                        ) : null}
                        {card.jaExistia ? <StatusBadge tone="indigo">Já existia</StatusBadge> : null}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--color-border)] pt-3">
                  <Button asChild size="sm" variant={pausado ? "outline" : "primary"}>
                    <Link href={`/app/ai/agents/${card.id}`}>
                      <Gear size={14} aria-hidden />
                      Configurar
                    </Link>
                  </Button>
                  {canWrite && card.ativo ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      data-testid={`desativar-assistente-${card.id}`}
                      disabled={pendente === card.id}
                      onClick={() => void desativar(card)}
                    >
                      <Pause size={14} aria-hidden />
                      {pendente === card.id ? "Desativando…" : "Desativar"}
                    </Button>
                  ) : null}
                  {canWrite && pausado ? (
                    <Button asChild size="sm">
                      <Link href={`/app/ai/agents/${card.id}`} data-testid={`publicar-assistente-${card.id}`}>
                        <Play size={14} aria-hidden />
                        Publicar
                      </Link>
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-testid={`testar-assistente-${card.specialtyKey ?? card.id}`}
                    disabled={!packAtivo}
                    onClick={() => void testar(card)}
                  >
                    <ChatCircle size={14} aria-hidden />
                    Testar
                  </Button>
                </div>
                {aberto === card.id ? (
                  <div
                    className="mt-3 space-y-1.5 rounded-lg bg-[var(--color-bg)] px-3 py-2 text-[13px]"
                    data-testid="teste-do-assistente"
                  >
                    {testando ? <p>Testando…</p> : null}
                    {teste ? (
                      <>
                        <p>
                          <span className="text-muted-foreground">Resultado:</span> {teste.resposta}
                        </p>
                        <p>
                          <span className="text-muted-foreground">Fonte usada:</span>{" "}
                          {teste.knowledge_hint || "nenhum trecho ainda"}
                        </p>
                        <p>
                          <span className="text-muted-foreground">Dado operacional:</span>{" "}
                          {teste.gestao_necessaria
                            ? "não conectado"
                            : teste.tool_que_seria_chamada
                              ? "disponível se a gestão estiver ligada"
                              : "não necessário nesta pergunta"}
                        </p>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </AppCard>
            </li>
          );
        })}
      </ul>
      {packAtivo ? <TestDriveDoPack packId={packId ?? null} instalado={packAtivo} /> : null}
    </div>
  );
}
