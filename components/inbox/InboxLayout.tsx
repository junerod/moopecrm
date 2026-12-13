"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { ROLE_RANK } from "@/lib/auth/types";
import { useSincronizarContatosDoAparelho } from "@/hooks/channels/useSincronizarContatosDoAparelho";
import { canalExigeModelo, estadoDaJanela, formatarDecorrido } from "@/lib/channels/janela";
import { JanelaFechadaAviso } from "@/components/inbox/JanelaFechadaAviso";
import { useClaimConversation } from "@/hooks/inbox/useClaimConversation";
import { useCloseConversation } from "@/hooks/inbox/useCloseConversation";
import { useMarkAsRead } from "@/hooks/inbox/useMarkAsRead";
import {
  useConversationsRealtime,
  type ConversationsFilters,
  type ConversationWithContact,
} from "@/hooks/inbox/useConversationsRealtime";
import { useConversation, isNotFound } from "@/hooks/inbox/useConversation";
import { ConversationList } from "./ConversationList";
import { InboxFilters, type InboxFiltersValue, type InboxTab } from "./InboxFilters";
import { ChatThread } from "./ChatThread";
import { AssignmentHistory } from "./AssignmentHistory";
import { CollisionBanner } from "./CollisionBanner";
import { Composer, type ComposerHandle } from "./Composer";
import { ConversationHeader } from "./ConversationHeader";
import { decisaoDeColisaoHumana } from "@/lib/inbox/colisao-humana";
import { comandoDaConversa } from "@/lib/inbox/comando-da-conversa";
import { rotuloDoDono } from "@/lib/inbox/rotulo-do-dono";
import { RetentionNotice } from "./RetentionNotice";
import { CRMSidePanel } from "./CRMSidePanel";
import type { Message as ConversationMensagem } from "@/lib/types/messaging";
import { InboxKeyboardShortcuts } from "./InboxKeyboardShortcuts";
import { CONVERSATION_QUEUE_STATUSES } from "@/lib/schemas";

import { ShortcutsHelpDialog } from "./ShortcutsHelpDialog";
// ADR-05: ícone de feature sai do mapa canônico, nunca do pacote direto.
import { CaretLeft, IdentificationCard } from "@/lib/ui/icons";
import { AlcaDeLargura, useLarguraSalva } from "./AlcaDeLargura";
import {
  CHAVE_LARGURA_FICHA,
  CHAVE_LARGURA_LISTA,
  LARGURA_DA_FICHA,
  LARGURA_DA_LISTA,
} from "@/lib/inbox/largura-das-colunas";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { parseAbaDaInbox } from "@/lib/inbox/aba-padrao";
import { ligacaoPerdidaEm } from "@/lib/waha/ligacao";
import { AvisoLigacaoPerdida } from "./AvisoLigacaoPerdida";
import { precisaBuscarConversaAvulsa } from "@/lib/inbox/deep-link-conversa";
import { contatoDoEmbed, rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { InboxEmptyState } from "./InboxEmptyState";
import { NovaConversaDialog } from "@/components/inbox/NovaConversaDialog";
import { EngrenagemDaCaixa } from "@/components/inbox/EngrenagemDaCaixa";
import { cn } from "@/lib/utils";

/**
 * QUAL COLUNA APARECE NO CELULAR — as duas saem da MESMA pergunta.
 *
 * Abaixo do `md` só cabe uma coluna por vez, então a lista e a conversa se
 * alternam. O defeito que esta função existe para tornar impossível é as duas
 * decidirem por dados DIFERENTES: a lista somia com `selectedId` (o id) e a
 * conversa aparecia com `selectedConversation` (o objeto já carregado). Entre
 * uma coisa e a outra existe uma janela em que nenhuma das duas aparece — e
 * essa janela tem dois casos reais no telefone:
 *
 *   1. o deep-link `/inbox/<id>`, enquanto a busca única ainda responde;
 *   2. a conversa fora do acesso, que é estado PERMANENTE — e cuja mensagem
 *      ("Conversa não encontrada") ficava escondida junto, deixando o dono
 *      numa tela branca sem nem o botão de voltar.
 *
 * Com uma pergunta só, "as duas escondidas" deixa de ser representável.
 * `md:flex` em ambas: no desktop as duas colunas convivem e a regra não vale.
 */
export function colunasDoCelular(temSelecao: boolean): { lista: string; conversa: string } {
  return {
    lista: temSelecao ? "hidden md:flex" : "flex",
    conversa: temSelecao ? "flex" : "hidden md:flex",
  };
}

/**
 * O QUE CADA ABA SIGNIFICA. Exportada porque é a definição em si — o defeito
 * que este mapa já teve (Minhas mostrando tudo que o atendente fechou) não
 * aparece em nenhuma tela até alguém reclamar, então vale prender por teste.
 */
export function tabToFilter(tab: InboxFiltersValue["tab"]): Partial<ConversationsFilters> {
  switch (tab) {
    case "unassigned":
      // Os DOIS estados de espera, não só `open`. A conversa que o automático
      // escalou é `pending` e não aparecia em aba nenhuma que o atendente vê —
      // "Fila" pedia `open`, "Minhas" exige dono, "IA" filtra `ai_handling` e
      // "Todas" é escondida do papel `agent` fora do modo `all`. A conversa que
      // mais precisa de uma pessoa era a única invisível.
      return { assigned_to: "unassigned", status: [...CONVERSATION_QUEUE_STATUSES] };
    case "mine":
      // Sem `exclude_finished` a aba mostra tudo que o atendente JÁ atendeu —
      // `Fechar` muda o status mas não solta o dono (de propósito: quem atendeu
      // é histórico). O lugar de "minhas fechadas" é a aba Fechadas.
      return { assigned_to: "me", exclude_finished: true };
    case "closed":
      return { status: "closed" };
    case "ai":
      return { status: "ai_handling" };
    case "ligacoes":
      return { ligacao_perdida: true, exclude_finished: true };
    case "all":
    default:
      return {};
  }
}

const FILTER_TABS: InboxTab[] = ["unassigned", "mine", "all", "closed", "ai", "ligacoes"];

/**
 * Lê ?filter= (G4-02, deep-link). ?filter=all é HONRADO mesmo para agent — a
 * lista volta RLS-scoped (a tab só some cosmeticamente). Sem query: Minhas.
 */
function parseFilterParam(v: string | null): InboxTab {
  return parseAbaDaInbox(v, FILTER_TABS);
}

interface InboxLayoutProps {
  initialSelectedId?: string | null;
}

export function InboxLayout({ initialSelectedId = null }: InboxLayoutProps = {}) {
  const { user, activeOrg } = useAuth();
  const orgId = activeOrg?.orgId ?? null;
  const podeLimparCaixa =
    user.is_platform_admin ||
    (activeOrg != null && ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin);
  useSincronizarContatosDoAparelho(Boolean(orgId));

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = parseFilterParam(searchParams.get("filter"));

  // tab vive na URL (?filter=); os demais filtros são estado local de sessão.
  const [aux, setAux] = useState<Omit<InboxFiltersValue, "tab">>({
    search: "",
    onlyUnread: false,
    papel: "comercial",
  });
  const filterValue: InboxFiltersValue = { tab, ...aux };
  const setFilterValue = useCallback(
    (next: InboxFiltersValue) => {
      if (next.tab !== tab) {
        const params = new URLSearchParams(searchParams);
        params.set("filter", next.tab);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }
      const { tab: _t, ...rest } = next;
      setAux(rest);
    },
    [tab, searchParams, router, pathname],
  );

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [novaConversaAberta, setNovaConversaAberta] = useState(false);
  /** A ficha do contato como painel deslizante — só existe abaixo do `xl`. */
  const [fichaAberta, setFichaAberta] = useState(false);
  const [listaPx, definirLista] = useLarguraSalva(CHAVE_LARGURA_LISTA, LARGURA_DA_LISTA);
  const [fichaPx, definirFicha] = useLarguraSalva(CHAVE_LARGURA_FICHA, LARGURA_DA_FICHA);
  /**
   * A mensagem escolhida para responder "em cima".
   *
   * Mora aqui, e não no composer, porque quem ESCOLHE é a lista de mensagens e
   * quem MOSTRA é o composer — são irmãos, e o estado comum é do pai.
   */
  const [respondendo, setRespondendo] = useState<ConversationMensagem | null>(null);
  const composerRef = useRef<ComposerHandle | null>(null);

  const filters: ConversationsFilters = useMemo(
    () => ({
      ...tabToFilter(filterValue.tab),
      search: filterValue.search || undefined,
      channel_session_id: filterValue.channel_session_id,
      tag: filterValue.tag,
      papel: filterValue.papel,
    }),
    [
      filterValue.tab,
      filterValue.search,
      filterValue.channel_session_id,
      filterValue.tag,
      filterValue.papel,
    ],
  );

  const clientFilter = useMemo(
    () =>
      filterValue.onlyUnread
        ? (c: ConversationWithContact) => (c.unread_count_for_assignee ?? 0) > 0
        : undefined,
    [filterValue.onlyUnread],
  );

  // We need the selected conversation object for header / composer / side panel.
  // Source it from the same query the list uses to avoid an extra request.
  const listQ = useConversationsRealtime(filters, orgId);
  const inList = useMemo(() => {
    const all = listQ.data?.pages.flatMap((p) => p.data) ?? [];
    return all.find((c) => c.id === selectedId) ?? null;
  }, [listQ.data, selectedId]);

  // Deep-link para conversa fora do filtro atual (ou fora do escopo do agent):
  // busca única RLS-scoped. 404/vazio ⇒ inacessível ⇒ estado vazio claro (GAP D),
  // nunca stack trace. A RLS (G4-01) é quem garante o não-vazamento.
  const needsFetch = precisaBuscarConversaAvulsa(selectedId, inList);
  const single = useConversation(selectedId, needsFetch);
  const selectedConversation: ConversationWithContact | null = inList ?? single.data ?? null;
  const selectionNotFound =
    needsFetch && !single.isPending && !single.data && isNotFound(single.error);

  const colunas = colunasDoCelular(Boolean(selectedId));

  const claim = useClaimConversation();
  const close = useCloseConversation();
  const [pausarLeituraId, setPausarLeituraId] = useState<string | null>(null);

  // A leitura da conversa aberta é do upstream e fica: sem ela o contador de
  // não-lidas nunca zera para quem abre a conversa.
  useMarkAsRead(
    selectedConversation?.id ?? null,
    selectedConversation?.unread_count_for_assignee ?? 0,
    pausarLeituraId === selectedConversation?.id,
  );

  // Aceita `null`: é o VOLTAR do celular, que limpa a seleção e devolve a lista.
  // É um SUPERCONJUNTO do `handleSelect` do upstream — o tipo dele não aceita
  // `null`, e sem isso o botão de voltar não teria o que chamar.
  //
  // A seleção NÃO vive na URL (só o `?filter=` vive) — então este voltar é
  // estado local, e o botão de voltar do navegador não desfaz a seleção. É a
  // limitação conhecida deste caminho; trocar por URL mudaria o deep-link de
  // conversa, que hoje entra por `initialSelectedId` vindo da rota.
  const handleSelect = useCallback((id: string | null) => {
    setSelectedId(id);
    setPausarLeituraId(null);
    // Sem isto, escolher "responder" numa conversa e trocar para outra levaria
    // a citação junto — e a resposta sairia citando mensagem de outro cliente.
    setRespondendo(null);
  }, [setPausarLeituraId]);
  const handleVisibleChange = useCallback((ids: string[]) => setVisibleIds(ids), []);
  const handleFocusReply = useCallback(() => {
    composerRef.current?.setMode("reply");
    composerRef.current?.focus();
  }, []);
  const handleFocusNote = useCallback(() => {
    composerRef.current?.setMode("note");
    composerRef.current?.focus();
  }, []);
  const handleUsarResposta = useCallback((texto: string) => {
    composerRef.current?.aplicarRascunho(texto);
  }, []);
  const handleClaim = useCallback(() => {
    if (!selectedConversation) return;
    claim.mutate({
      conversation_id: selectedConversation.id,
      expected_assignee: selectedConversation.assigned_to_user_id,
    });
  }, [claim, selectedConversation]);
  const handleClose = useCallback(() => {
    if (!selectedConversation) return;
    close.mutate({ conversation_id: selectedConversation.id });
  }, [close, selectedConversation]);

  // A janela vence SOZINHA com a aba aberta. Sem este relógio, quem deixa o
  // inbox aberto a tarde inteira seguiria com o composer liberado numa conversa
  // que já venceu — e o bloqueio só apareceria no próximo recarregamento.
  const [agoraJanela, setAgoraJanela] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgoraJanela(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  // A janela de 24h fecha o composer, e o motivo DIZ há quanto tempo fechou.
  //
  // Antes disto o texto livre saía, o CRM marcava `failed` e o operador via um
  // `131047` — descobrindo a regra pelo erro, uma mensagem por vez. Barrar aqui
  // é o pedido explícito do dono: se não dá para enviar, que não deixe tentar.
  //
  // Reusa o `blockedReason` que já existe (contato bloqueado/anonimizado) em vez
  // de um segundo mecanismo de bloqueio: dois caminhos para desabilitar o mesmo
  // composer divergem, e o segundo esquece de cobrir o áudio ou o anexo.
  const janela = estadoDaJanela(
    selectedConversation?.channel_sessions?.provider ?? null,
    selectedConversation?.last_inbound_at ?? null,
    agoraJanela,
  );
  const motivoDaJanela =
    janela.tipo === "fechada"
      ? janela.fechadaHaMs === null
        ? "O cliente ainda não escreveu — a janela de 24h nunca abriu. Só um modelo aprovado sai daqui."
        : `A janela de 24h fechou há ${formatarDecorrido(janela.fechadaHaMs)}. Só um modelo aprovado sai daqui — texto livre é recusado pela plataforma.`
      : null;

  const blockedReason = selectedConversation?.contacts?.is_blocked
    ? "Contato bloqueado — envio de mensagens desabilitado."
    : selectedConversation?.contacts?.is_anonymized
      ? "Contato anonimizado — não é possível enviar mensagens."
      : null;

  // Altura da grade: a conta desconta a barra de cima e o respiro da casca.
  //   3.5rem           TopBar (`h-14`)
  //   2 * --shell-pad  padding do <main> (12px no celular, 24px no desktop)
  //
  // No celular a grade cancela o respiro e a altura volta a ser só a barra.
  // `dvh` porque no celular `vh` ignora a barra do navegador.
  return (
    <div
      className="grid h-[calc(100dvh-3.5rem)] w-full grid-cols-1 max-md:-m-[var(--shell-pad)] md:h-[calc(100dvh-3.5rem-2*var(--shell-pad))] md:[grid-template-columns:var(--inbox-lista)_minmax(0,1fr)] xl:[grid-template-columns:var(--inbox-lista)_minmax(0,1fr)_var(--inbox-ficha)]"
      style={{
        ["--inbox-lista" as string]: `${listaPx}px`,
        ["--inbox-ficha" as string]: `${fichaPx}px`,
      }}
      /*
       * O ESTADO DO TEMPO REAL, LEGÍVEL DE FORA — mesmo par que o dossiê do lead
       * já publica (`LeadDossier`), e pela mesma razão: quando a entrega morre,
       * nenhuma tela avisa. Foi o único achado que atravessou o dia intacto
       * quando o realtime quebrou pela primeira vez, e voltou a morder agora.
       *
       * `divergencias` é o que a rede de segurança contou: refetch trouxe estado
       * novo que o canal NÃO tinha entregue. Zero com o canal vivo; subindo é a
       * assinatura de canal que assina e não entrega — o defeito que não grita.
       *
       * ⚠️ `data-realtime-status` vem do STATUS do canal, não de um objeto que
       * existe sempre. A primeira versão desta linha derivava o valor de
       * `listQ.seguranca`, que nunca é nulo — ela diria `ativo` inclusive com o
       * canal morto. Controle decorativo é pior que controle nenhum: mente com
       * cara de instrumento.
       *
       * Atributo de dado e não texto na tela de propósito: quem lê isto é o
       * teste e quem depura, não o atendente. Pôr um aviso permanente na cara de
       * quem atende seria ruído; esconder o sinal do todo é o que custou o dia.
       */
      data-realtime-status={listQ.realtimeStatus}
      data-refetch-divergencias={listQ.seguranca?.divergencias ?? 0}
    >
      {/*
        NO CELULAR, UMA COISA POR VEZ.

        Antes as duas colunas caíam empilhadas em `grid-cols-1`: a lista inteira
        primeiro e a conversa DEPOIS dela. Para responder era preciso rolar a
        lista toda até o fim, e o composer ficava fora da tela — que é o
        "incômodo" relatado por quem atende do telefone.

        Sem media query em JavaScript de propósito: `useMediaQuery` decide DEPOIS
        da hidratação, então a primeira pintura mostra o layout errado e pisca. A
        classe condicional é resolvida pelo CSS, na primeira pintura, e some no
        `md` — onde as duas colunas cabem juntas e a regra não se aplica.
      */}
      <div
        className={cn(
          "relative h-full min-h-0 flex-col border-r border-border/70 bg-muted/20 md:flex",
          colunas.lista,
        )}
      >
        <AlcaDeLargura
          lado="lista"
          valor={listaPx}
          limites={LARGURA_DA_LISTA}
          rotulo="Ajustar a largura da lista de conversas"
          onChange={definirLista}
          className="-right-1.5 hidden md:block"
        />
        <InboxFilters value={filterValue} onChange={setFilterValue} />
        <div className="border-b border-[var(--color-border)] px-3 py-2">
          <div className="flex items-stretch gap-1.5">
            <button
              type="button"
              data-testid="inbox-nova-conversa-btn"
              className="min-w-0 flex-1 rounded-lg bg-[var(--color-surface)] px-3 py-1.5 text-left text-xs font-medium ring-1 ring-[var(--color-border)] hover:bg-[var(--color-bg)]"
              onClick={() => setNovaConversaAberta(true)}
            >
              + Nova conversa
            </button>
            {podeLimparCaixa ? <EngrenagemDaCaixa onLimpou={() => handleSelect(null)} /> : null}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <ConversationList
            filters={filters}
            lista={listQ}
            selectedId={selectedId}
            onSelect={handleSelect}
            clientFilter={clientFilter}
            onVisibleChange={handleVisibleChange}
          />
        </div>
      </div>

      {/*
        AS DUAS COLUNAS DECIDEM PELO MESMO DADO — `selectedId`, não o objeto.

        A da lista some quando há `selectedId`; se esta aparecesse só quando a
        conversa já está CARREGADA, a janela entre as duas coisas não mostra
        nenhuma das colunas. No celular isso é a tela em branco, e ela tem dois
        casos reais: o instante do deep-link `/inbox/<id>`, enquanto a busca
        única ainda responde; e o estado permanente de conversa fora do acesso,
        cuja mensagem ("Conversa não encontrada") é justamente o que ficava
        escondido — deixando o dono numa tela vazia, sem sequer o botão de
        voltar, porque ele morava dentro do ramo da conversa carregada.
      */}
      <div
        className={cn(
          "h-full min-h-0 flex-col bg-[var(--inbox-thread-bg)] md:flex",
          colunas.conversa,
        )}
      >
        {/*
          A barra do celular vive FORA do ramo da conversa carregada: o caminho
          de volta tem de existir inclusive quando não há o que mostrar — é aí
          que ele é a única saída. A porta da ficha, essa sim, depende da
          conversa, e só aparece quando há uma.
        */}
        {selectedId && (
          <div className="flex items-center gap-1 border-b border-border px-1 py-1 md:hidden">
            <Button
              variant="ghost"
              size="sm"
              className="h-9 gap-1 px-2"
              onClick={() => handleSelect(null)}
            >
              <CaretLeft size={16} />
              Conversas
            </Button>
            <div className="flex-1" />
            {selectedConversation && (
              <Sheet open={fichaAberta} onOpenChange={setFichaAberta}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-9 gap-1 px-2 xl:hidden">
                    <IdentificationCard size={16} />
                    Ficha
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[min(22rem,90vw)] overflow-y-auto p-0">
                  <SheetTitle className="sr-only">Ficha do contato</SheetTitle>
                  <CRMSidePanel conversation={selectedConversation} onUsarResposta={handleUsarResposta} />
                </SheetContent>
              </Sheet>
            )}
          </div>
        )}
        {selectedConversation ? (
          <>
            {ligacaoPerdidaEm(selectedConversation.metadata) && (
              <AvisoLigacaoPerdida onColocarNoCampo={handleUsarResposta} />
            )}
            <ConversationHeader
              conversation={selectedConversation}
              onMarcadaNaoLida={() => {
                handleSelect(null);
                setPausarLeituraId(selectedConversation.id);
              }}
            />
            <AssignmentHistory conversationId={selectedConversation.id} />
            <div className="min-h-0 flex-1 overflow-hidden">
              <ChatThread conversationId={selectedConversation.id} onResponder={setRespondendo} />
            </div>
            <RetentionNotice conversationId={selectedConversation.id} />
            {(() => {
              const colisao = decisaoDeColisaoHumana({
                viewerUserId: user.id,
                assignedToUserId: selectedConversation.assigned_to_user_id,
              });
              const comando = comandoDaConversa({
                status: selectedConversation.status,
                assigned_to_user_id: selectedConversation.assigned_to_user_id,
                assigned_to_user_name: selectedConversation.assigned_to_user_name ?? null,
                assignee_kind: selectedConversation.assignee_kind ?? null,
                bot_silenced_until: selectedConversation.bot_silenced_until ?? null,
              }).comando;
              const nomeOutro = rotuloDoDono({ viewerUserId: user.id, comando }).texto.replace(
                / está atendendo$/,
                "",
              );
              return (
                <>
                  {!colisao.podeEnviar && (
                    <CollisionBanner
                      conversationId={selectedConversation.id}
                      expectedAssignee={colisao.ownerId}
                      nome={nomeOutro}
                    />
                  )}
                  {motivoDaJanela &&
                    colisao.podeEnviar &&
                    canalExigeModelo(selectedConversation.channel_sessions?.provider) && (
                    <JanelaFechadaAviso
                      conversationId={selectedConversation.id}
                      provider={selectedConversation.channel_sessions?.provider ?? null}
                      motivo={`Para iniciar/retomar esta conversa, escolha um modelo aprovado. ${motivoDaJanela}`}
                    />
                  )}
                  <Composer
                    ref={composerRef}
                    conversationId={selectedConversation.id}
                    blockedReason={blockedReason}
                    janelaFechada={colisao.podeEnviar ? motivoDaJanela : null}
                    envioBloqueadoPorDono={!colisao.podeEnviar}
                    disabled={selectedConversation.status === "closed"}
                    contactName={rotuloDoContato(contatoDoEmbed(selectedConversation.contacts))}
                    respondendo={respondendo}
                    onCancelarResposta={() => setRespondendo(null)}
                    currentContactId={selectedConversation.contact_id}
                  />
                </>
              );
            })()}
          </>
        ) : selectionNotFound ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
            Conversa não encontrada ou fora do seu acesso.
          </div>
        ) : (
          <InboxEmptyState variante="thread" />
        )}
      </div>

      <div className="relative hidden h-full min-h-0 xl:block">
        <AlcaDeLargura
          lado="ficha"
          valor={fichaPx}
          limites={LARGURA_DA_FICHA}
          rotulo="Ajustar a largura da ficha do contato"
          onChange={definirFicha}
          className="-left-1.5"
        />
        <CRMSidePanel conversation={selectedConversation} onUsarResposta={handleUsarResposta} />
      </div>

      <InboxKeyboardShortcuts
        visibleIds={visibleIds}
        selectedId={selectedId}
        onSelect={handleSelect}
        onFocusReply={handleFocusReply}
        onFocusNote={handleFocusNote}
        onClaim={handleClaim}
        onClose={handleClose}
        onToggleHelp={() => setHelpOpen((v) => !v)}
      />
      <ShortcutsHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <NovaConversaDialog
        open={novaConversaAberta}
        onOpenChange={setNovaConversaAberta}
        onAbriu={(id) => {
          setSelectedId(id);
          setFilterValue({ ...filterValue, tab: "all", papel: "todos", search: "" });
        }}
      />
    </div>
  );
}
