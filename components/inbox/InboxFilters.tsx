"use client";
import { useT } from "@/hooks/i18n/useT";
import { useEffect, useState } from "react";
import { MagnifyingGlass } from "@/lib/ui/icons";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { channelLabel, useChannelSessions } from "@/hooks/channels/useChannelSessions";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useConversationTagVocabulary } from "@/hooks/inbox/useConversationTags";
import { useConversationCounts } from "@/hooks/inbox/useConversationCounts";
import { rotuloDoDiaDaFila } from "@/lib/inbox/corte-da-fila";
import type { Role, VisibilityMode } from "@/lib/auth/types";
import { type FiltroDePapel } from "@/lib/crm/papel-e-temperatura";
import { ESTILO_DO_TOM } from "@/lib/design-system/tones";
import { TOM_DA_ABA, type AbaDoInbox } from "@/lib/inbox/tom-da-tag";
import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { QueueWaitSummary } from "./QueueWaitSummary";
import { AjudaLigacaoPerdida } from "./AjudaLigacaoPerdida";
import { ConfiguracaoAberturaLigacao } from "./ConfiguracaoAberturaLigacao";

export type InboxTab = AbaDoInbox;

const INBOX_TABS: { value: InboxTab; label: string }[] = [
  { value: "unassigned", label: "Fila" },
  { value: "mine", label: "Minhas" },
  { value: "all", label: "Todas" },
  { value: "closed", label: "Fechadas" },
  { value: "ai", label: "IA" },
  { value: "ligacoes", label: "Ligações" },
];

/**
 * Visões visíveis por papel + escopo (G4-02, acceptance 1). 'Todas' fica oculta
 * para `agent` quando visibility_mode ≠ 'all'; viewer/manager/admin sempre veem.
 * É apenas cosmético — a RLS (G4-01) é quem garante o escopo mesmo via ?filter=all.
 */
export function visibleInboxTabs(role: Role, mode: VisibilityMode | undefined): InboxTab[] {
  const hideAll = role === "agent" && mode !== "all";
  return INBOX_TABS.filter((t) => !(t.value === "all" && hideAll)).map((t) => t.value);
}

const FILTRO_PAPEL_OPCOES: { value: FiltroDePapel; label: string }[] = [
  { value: "comercial", label: "Comercial" },
  { value: "equipe", label: "Equipe" },
  { value: "lead", label: "Leads" },
  { value: "cliente", label: "Clientes" },
  { value: "ignorado", label: "Ignorados" },
  { value: "todos", label: "Todos" },
];

export interface InboxFiltersValue {
  tab: InboxTab;
  search: string;
  onlyUnread: boolean;
  channel_session_id?: string;
  tag?: string;
  papel: FiltroDePapel;
}

interface Props {
  value: InboxFiltersValue;
  onChange: (next: InboxFiltersValue) => void;
}

export function InboxFilters({ value, onChange }: Props) {
  const t = useT();
  const [searchInput, setSearchInput] = useState(value.search);
  const { data: channels } = useChannelSessions({ refetchInterval: 30_000 });
  const { activeOrg } = useAuth();
  const { data: tagVocabulary } = useConversationTagVocabulary(activeOrg?.orgId ?? null);
  const { data: counts } = useConversationCounts(activeOrg?.orgId ?? null);

  const tabs = activeOrg
    ? visibleInboxTabs(activeOrg.role, activeOrg.visibility_mode)
    : INBOX_TABS.map((t) => t.value);
  const countFor: Partial<Record<InboxTab, number>> = {
    unassigned: counts?.unassigned,
    mine: counts?.mine,
    all: counts?.all,
    ligacoes: counts?.ligacoes,
  };
  // Filtrar por um número que saiu da lista (o operador acabou de excluir o
  // canal) deixa o inbox mostrando um subconjunto — às vezes vazio — sem nada na
  // tela dizendo que há filtro. O número some do dropdown junto com o canal, e o
  // alternador inteiro sumiria com ele se sobrasse menos de dois.
  const filtroForaDaLista =
    value.channel_session_id != null &&
    channels != null &&
    !channels.some((c) => c.id === value.channel_session_id);
  // Alternador só aparece com 2+ números — com um só não há o que alternar.
  const showChannelSwitch = (channels?.length ?? 0) >= 2 || filtroForaDaLista;

  // Debounce search input → propagate to parent.
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== value.search) {
        onChange({ ...value, search: searchInput });
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const extras = (idNaoLidos: string) => (
    <>
      <div
        data-testid="filtros-lado-a-lado"
        className={`grid gap-1.5 ${showChannelSwitch ? "grid-cols-2" : "grid-cols-1"}`}
      >
        {showChannelSwitch && (
          <Select
            value={value.channel_session_id ?? "all"}
            onValueChange={(v) =>
              onChange({ ...value, channel_session_id: v === "all" ? undefined : v })
            }
          >
            <SelectTrigger className="h-8 min-w-0 px-2 text-xs" aria-label="Filtrar por canal">
              <SelectValue placeholder={t("Todos os números")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os números</SelectItem>
              {filtroForaDaLista && value.channel_session_id != null && (
                <SelectItem value={value.channel_session_id}>Número removido</SelectItem>
              )}
              {channels?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {channelLabel(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select
          value={value.papel}
          onValueChange={(v) => onChange({ ...value, papel: v as FiltroDePapel })}
        >
          <SelectTrigger className="h-8 min-w-0 px-2 text-xs" aria-label="Filtrar por papel">
            <SelectValue placeholder={t("Comercial")} />
          </SelectTrigger>
          <SelectContent>
            {FILTRO_PAPEL_OPCOES.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {(tagVocabulary?.length ?? 0) > 0 && (
        <Select
          value={value.tag ?? "all"}
          onValueChange={(v) => onChange({ ...value, tag: v === "all" ? undefined : v })}
        >
          <SelectTrigger className="h-8 text-sm" aria-label="Filtrar por tag">
            <SelectValue placeholder={t("Todas as tags")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as tags</SelectItem>
            {tagVocabulary?.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <div className="flex items-center justify-between">
        <Label htmlFor={idNaoLidos} className="text-xs text-muted-foreground">
          {t("Apenas não lidos")}
        </Label>
        <Switch
          id={idNaoLidos}
          checked={value.onlyUnread}
          onCheckedChange={(v) => onChange({ ...value, onlyUnread: v })}
        />
      </div>
    </>
  );

  return (
    <div className="space-y-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[var(--color-text)]">Conversas</p>
        <AjudaDaTela
          testid="ajuda-caixa"
          titulo="Como usar a caixa"
          texto="A lista à esquerda é quem escreveu. O fio à direita é a conversa, no mesmo jeito de uma caixa de WhatsApp: a última frase, a hora e, quando há mensagem nova, o número azul."
          passos={[
            "Fila é quem ainda não tem dono. Minhas é o que está com você. Ligações é quem chamou e ninguém atendeu. IA é o automático. Fechadas guarda o que já encerrou.",
            "Toque na pessoa para abrir a conversa. No celular, a lista some e volta com a seta.",
            "Sugerir escreve um rascunho neste campo. Você revisa e só então envia. A aba Ligações, se um gerente ligar o interruptor, manda uma frase e para. O ? dessa aba explica.",
            "A engrenagem, quando aparece, é cuidado da caixa: zerar a fila ou limpar. As duas pedem confirmação.",
          ]}
          capitulo="mensagens"
        />
      </div>
      <div className="relative">
        <MagnifyingGlass
          size={14}
          weight="regular"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t("Buscar mensagens…")}
          className="h-8 pl-8 text-sm"
          aria-label="Buscar conversas"
        />
      </div>

      <div className="hidden space-y-2 md:block">{extras("only-unread")}</div>
      <details className="md:hidden">
        <summary className="cursor-pointer text-[12px] font-medium text-[var(--color-text-muted)]">
          Filtros
        </summary>
        <div className="mt-2 space-y-2">{extras("only-unread-mobile")}</div>
      </details>

      <Tabs
        value={value.tab}
        onValueChange={(v) => onChange({ ...value, tab: v as InboxTab })}
      >
        {/*
          A lista compartilhada tem altura fixa e rola na horizontal. O `!`
          ganha dessa regra: senão Fechadas, IA e Ligações ficam cortadas
          numa linha só, como na foto. O auto-fit põe três por linha na
          coluna estreita e uma linha só quando a pessoa alarga a lista.
        */}
        <TabsList
          data-testid="abas-da-caixa"
          className="!grid !h-auto !w-full !max-w-none !overflow-visible !bg-transparent !p-0"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(4.6rem, 1fr))", gap: "0.25rem" }}
        >
          {tabs.map((tab) => {
            const meta = INBOX_TABS.find((t) => t.value === tab)!;
            const count = countFor[tab];
            const cor = ESTILO_DO_TOM[TOM_DA_ABA[tab]];
            const ativo = value.tab === tab;
            return (
              <TabsTrigger
                key={tab}
                value={tab}
                data-testid={`inbox-tab-${tab}`}
                className="!h-8 !w-full min-w-0 justify-center gap-1 !rounded-full border !px-1 text-[11px] font-medium !shadow-none data-[state=active]:shadow-none"
                style={
                  ativo
                    ? { background: cor.bg, color: cor.fg, borderColor: "transparent" }
                    : { background: "transparent", color: cor.fg, borderColor: cor.bg }
                }
              >
                {meta.label}
                {typeof count === "number" && count > 0 && (
                  <span className="tabular-nums opacity-80">{count}</span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <QueueWaitSummary visible={value.tab === "unassigned"} />
      {value.tab === "unassigned" && counts?.fila_desde ? (
        <p data-testid="fila-desde" className="text-xs leading-5 text-muted-foreground">
          A fila mostra quem entrou a partir de {rotuloDoDiaDaFila(counts.fila_desde)}. Quem
          chegou antes continua em Todas.
        </p>
      ) : null}
      {value.tab === "ligacoes" && (
        <div className="space-y-2 pt-1" data-testid="faixa-ligacoes">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs leading-5 text-muted-foreground">
              A saudação automática, quando um gerente liga, manda uma frase e para. Quem ficou
              nesta lista não recebeu essa frase. O ? explica o teto, o horário e o interruptor.
            </p>
            <AjudaLigacaoPerdida />
          </div>
          <ConfiguracaoAberturaLigacao />
        </div>
      )}
    </div>
  );
}
