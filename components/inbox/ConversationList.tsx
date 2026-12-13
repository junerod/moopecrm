"use client";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { hrefComAjuda } from "@/lib/manual/porta";
import { Skeleton } from "@/components/ui/skeleton";
import { useChannelSessions } from "@/hooks/channels/useChannelSessions";

import { useAutomaticoAtivo } from "@/hooks/ai/useAutomaticoAtivo";
import { useAuth } from "@/hooks/auth/AuthProvider";

import { ConversationListItem } from "./ConversationListItem";
import { LegendaDoCanal, textoDaFaceVazia } from "./LegendaDoCanal";
import { faceDaConversa, type FaceDaConversa } from "@/lib/channels/face-da-conversa";
import { EmptyInbox } from "@/components/empty";
import {
  useConversationsRealtime,
  type ConversationsFilters,
  type ConversationWithContact,
} from "@/hooks/inbox/useConversationsRealtime";
import { IndicadorDeCarga } from "@/components/feedback/IndicadorDeCarga";

interface Props {
  filters: ConversationsFilters;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** A mesma query do pai — um canal Realtime, não dois. */
  lista: ReturnType<typeof useConversationsRealtime>;
  /** Optional client-side filter (e.g. only-unread). */
  clientFilter?: (c: ConversationWithContact) => boolean;
  /** Notifies parent when the visible list changes (used by keyboard nav). */
  onVisibleChange?: (ids: string[]) => void;
}

export function ConversationList({
  filters,
  selectedId,
  onSelect,
  lista: q,
  clientFilter,
  onVisibleChange,
}: Props) {
  // Só mostra POR ONDE a conversa entrou quando há mais de um número. Com um
  // só, o rótulo seria a mesma palavra em toda linha — ruído que ensina o olho
  // a ignorar a área onde vivem os avisos que importam.
  //
  // `?? []` e não `undefined`: enquanto a lista de canais carrega, o certo é
  // NÃO mostrar. Mostrar e sumir depois é pior que aparecer um instante tarde.
  const { user } = useAuth();
  const pathname = usePathname();
  const search = useSearchParams();
  const canais = useChannelSessions().data ?? [];
  const maisDeUmCanal = canais.length > 1;

  // Fila (G5-03): a lista já vem ordenada por tempo de espera (server), então a
  // posição é o índice na lista visível. Só mostramos posição/espera nessa visão.
  const isQueue = filters.assigned_to === "unassigned";
  // Uma leitura por lista, compartilhada por todas as linhas (react-query dedupa
  // com o cabeçalho, que faz a mesma pergunta).
  const automaticoDaOrg = useAutomaticoAtivo();

  const items = useMemo(() => {
    const all: ConversationWithContact[] = q.data?.pages.flatMap((p) => p.data) ?? [];
    return clientFilter ? all.filter(clientFilter) : all;
  }, [q.data, clientFilter]);
  const [faceAtiva, setFaceAtiva] = useState<FaceDaConversa | null>(null);
  const contagemDaFace = useMemo(() => {
    const n: Record<FaceDaConversa, number> = { whatsapp: 0, direct: 0, instagram: 0 };
    for (const conversa of items) {
      const face = faceDaConversa({
        provider: conversa.channel_sessions?.provider,
        metadata: conversa.metadata,
      });
      if (face) n[face] += 1;
    }
    return n;
  }, [items]);
  const visiveis = useMemo(
    () =>
      faceAtiva
        ? items.filter(
            (conversa) =>
              faceDaConversa({
                provider: conversa.channel_sessions?.provider,
                metadata: conversa.metadata,
              }) === faceAtiva,
          )
        : items,
    [faceAtiva, items],
  );

  // Notify parent of currently-visible IDs (for j/k nav). Must use effect
  // (not render-time call) — invoking onVisibleChange during render triggers
  // setState in InboxLayout from inside ConversationList's render phase,
  // which React 19 forbids.

  /**
   * O badge de atendente só entra quando DISCRIMINA — mesma regra do badge de
   * canal, e pelo mesmo motivo escrito lá: rótulo que se repete em toda linha
   * ensina o olho a ignorar a área onde vivem os avisos que importam.
   *
   * Medido nas abas: "Fila" filtra `assigned_to=unassigned` (nenhuma linha tem
   * dono), "Minhas" filtra `assigned_to=me` (todas têm o MESMO) e "IA" filtra por
   * status. Sobram "Todas" e "Fechadas" — e mesmo nelas, só vale se a página
   * realmente tiver mais de um dono distinto.
   */
  const mostrarAtendente = useMemo(() => {
    if (filters.assigned_to) return false;
    const donos = new Set(
      items.map((i) => i.assigned_to_user_id).filter((id): id is string => Boolean(id)),
    );
    return donos.size > 1;
  }, [filters.assigned_to, items]);

  useEffect(() => {
    if (onVisibleChange) onVisibleChange(visiveis.map((i) => i.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiveis]);

  if (q.isLoading) {
    return (
      <div className="space-y-3 p-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (q.isError) {
    return (
      <div className="p-4 text-center text-sm text-muted-foreground">
        <p>Erro ao carregar conversas.</p>
        <Button
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={() => q.refetch()}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (items.length === 0 && filters.ligacao_perdida) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
        Nenhuma ligação perdida. Quando alguém ligar e ninguém atender, a conversa aparece aqui se a saudação automática não sair.
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <EmptyInbox
          secondary={{
            label: "Como usar o sistema",
            href: hrefComAjuda(pathname, search.toString(), "mensagens"),
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <LegendaDoCanal ativa={faceAtiva} contagem={contagemDaFace} onEscolher={setFaceAtiva} />
      <IndicadorDeCarga
        ativo={q.isFetching && !q.isLoading && !q.isFetchingNextPage}
        rotulo="Atualizando conversas…"
      />
      {visiveis.length === 0 ? (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground" data-testid="filtro-face-vazio">
          {faceAtiva ? textoDaFaceVazia(faceAtiva) : "Nenhuma conversa neste tipo."}
        </p>
      ) : null}
      <div className="flex-1 overflow-y-auto">
        {visiveis.map((c, i) => (
          <ConversationListItem
            key={c.id}
            conversation={c}
            isSelected={c.id === selectedId}
            onSelect={onSelect}
            queuePosition={isQueue ? i + 1 : undefined}
            mostrarCanal={maisDeUmCanal}
            mostrarAtendente={mostrarAtendente}
            automaticoDaOrg={automaticoDaOrg.data}
            viewerUserId={user.id}
            zebraImpar={i % 2 === 1}
          />
        ))}
        {q.hasNextPage && (
          <div className="flex justify-center p-3">
            <Button
              size="sm"
              variant="outline"
              onClick={() => q.fetchNextPage()}
              disabled={q.isFetchingNextPage}
            >
              {q.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
