"use client";
import { format, formatDistanceToNowStrict } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Robot } from "@/lib/ui/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ds/StatusBadge";
import { TagChip } from "@/components/ds/TagChip";
import { comandoDaConversa } from "@/lib/inbox/comando-da-conversa";
import { rotuloDoDono } from "@/lib/inbox/rotulo-do-dono";
import { cn } from "@/lib/utils";
import type { ConversationWithContact } from "@/hooks/inbox/useConversationsRealtime";
import { contatoDoEmbed, rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { ehTemperaturaDoLead } from "@/lib/crm/papel-e-temperatura";
import { CLASSE_DOT_TEMPERATURA } from "@/lib/crm/temperatura-visual";
import { metaDaLinha } from "@/lib/inbox/meta-da-linha";
import { faceDaConversa } from "@/lib/channels/face-da-conversa";
import { ChipDoCanal, MarcaNaFoto } from "./SeloDoCanal";
import { classeFundoDaLinha } from "@/lib/inbox/fundo-da-linha";
import { SeloDaPessoa } from "./SeloDaPessoa";
import { TextoWhatsapp } from "./TextoWhatsapp";

interface Props {
  conversation: ConversationWithContact;
  isSelected: boolean;
  onSelect: (id: string) => void;
  /** Posição 1-based na fila (G5-03). Presente só na visão Fila. */
  queuePosition?: number;
  /**
   * Mostrar POR ONDE a conversa entrou.
   *
   * Só com mais de um número conectado. Com um só, o rótulo seria a mesma
   * palavra em toda linha da lista — ruído que ensina o olho a ignorar a área
   * onde vivem os avisos que importam (bloqueado, tags).
   */
  mostrarCanal?: boolean;
  /**
   * Mostrar QUEM está no comando de cada conversa.
   *
   * Mesma regra do canal, e pelo mesmo motivo: só quando o rótulo DISCRIMINA. Nas
   * abas "Fila" (todas sem dono), "Minhas" (todas do mesmo dono) e "IA" o badge
   * seria a mesma palavra em toda linha — ruído que ensina o olho a ignorar a
   * área onde vivem os avisos que importam. Quem decide é a lista, que é quem
   * sabe quantos donos distintos ela tem.
   */
  mostrarAtendente?: boolean;
  /**
   * A org tem atendimento automático de pé? Vem por PROP e não por hook: um hook
   * por linha faria 50 assinaturas de query na mesma lista para responder a MESMA
   * pergunta org-wide. `undefined` = "não sei", e a função trata isso como "não
   * afirme nada".
   */
  automaticoDaOrg?: boolean;
  viewerUserId?: string;
  /** Índice 0-based na lista visível — fundo alternado (zebra). */
  zebraImpar?: boolean;
}

const STATUS_DOT: Record<string, string> = {
  open: "bg-muted-foreground/60",
  claimed: "bg-blue-500",
  ai_handling: "bg-purple-500",
  closed: "bg-muted-foreground/30",
  archived: "bg-muted-foreground/20",
};

function initials(name: string | null | undefined, fallback: string): string {
  const v = (name ?? "").trim();
  if (!v) return fallback.slice(0, 2).toUpperCase();
  const parts = v.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback.slice(0, 2).toUpperCase();
  if (parts.length === 1) return (parts[0] ?? "").slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? "";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return (first + last).toUpperCase();
}

function relativeTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return format(d, "HH:mm");
  const diff = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
  if (diff < 7) return formatDistanceToNowStrict(d, { addSuffix: false, locale: ptBR });
  return format(d, "dd/MM");
}

/** "Aguardando há 5 min" — desde a última mensagem do cliente (fallback: criação). */
function waitingLabel(conversation: ConversationWithContact): string {
  const since = conversation.last_inbound_at ?? conversation.created_at;
  if (!since) return "Aguardando";
  return `Aguardando ${formatDistanceToNowStrict(new Date(since), { addSuffix: true, locale: ptBR })}`;
}

export function ConversationListItem({
  conversation,
  isSelected,
  onSelect,
  queuePosition,
  mostrarCanal,
  mostrarAtendente,
  automaticoDaOrg,
  viewerUserId,
  zebraImpar,
}: Props) {
  const c = contatoDoEmbed(conversation.contacts);
  const displayName = rotuloDoContato(c);
  const phoneFallback = c?.phone_number ?? "??";
  const tagsDoContato = c?.tags ?? [];
  const tagsDaConversa = conversation.tags ?? [];
  const tags: string[] = [];
  for (const t of [...tagsDoContato, ...tagsDaConversa]) {
    if (!tags.includes(t)) tags.push(t);
  }
  const visibleTags = tags.slice(0, 3);
  const overflow = tags.length - visibleTags.length;
  const cru = conversation.last_message_preview?.trim() ?? "";
  const truncated = cru.length > 72 ? `${cru.slice(0, 72)}…` : cru;
  const time = relativeTime(conversation.last_message_at);
  const unread = conversation.unread_count_for_assignee ?? 0;
  const dot = STATUS_DOT[conversation.status] ?? STATUS_DOT.open;
  const meta = metaDaLinha({
    papel: c?.papel,
    crm_leads: c?.crm_leads,
    demandas: c?.demandas,
  });
  const temp = (c?.crm_leads ?? []).find((l) => l.status === "open")?.temperatura;
  const tempDot = ehTemperaturaDoLead(temp) ? CLASSE_DOT_TEMPERATURA[temp] : null;

  /**
   * Quem manda, pela MESMA regra do cabeçalho.
   *
   * `status === 'ai_handling'` era um proxy ruim e foi medido: o único escritor
   * desse status em produção é o botão "Devolver ao automático", então o ícone de
   * robô aparecia só em conversa que já tinha sido escalada E devolvida — nunca
   * na que o automático atendeu do começo ao fim, que é a maioria.
   */
  const { comando } = comandoDaConversa({
    status: conversation.status,
    assigned_to_user_id: conversation.assigned_to_user_id,
    assigned_to_user_name: conversation.assigned_to_user_name ?? null,
    assignee_kind: conversation.assignee_kind ?? null,
    bot_silenced_until: conversation.bot_silenced_until ?? null,
    force_human: c?.force_human ?? null,
    automaticoDaOrg,
  });
  const isAi = comando.quem === "automatico";

  // O número DA EMPRESA por onde esta conversa chegou — não o do cliente. Com
  // dois canais é o que decide o tom da resposta e qual número a pessoa vê
  // respondendo. Cai no nome do canal quando não há número (canal recém-criado).
  const canal = conversation.channel_sessions ?? null;
  const rotuloCanal = canal?.phone_number ?? canal?.display_name ?? null;
  const face = faceDaConversa({
    provider: canal?.provider,
    metadata: conversation.metadata,
  });
  const detalheDoNumero = face === "whatsapp" && mostrarCanal ? rotuloCanal : null;
  const detalheDoDirect = face === "direct" && mostrarCanal ? rotuloCanal : null;

  return (
    <button
      type="button"
      data-conversation-id={conversation.id}
      data-papel={c?.papel ?? ""}
      onClick={() => onSelect(conversation.id)}
      className={cn(
        "group flex w-full items-start gap-3 border-b border-[var(--color-border)] px-3 py-3 text-left transition-colors duration-150 hover:bg-[var(--color-surface-elevated)]",
        isSelected && "ring-2 ring-inset ring-[#1677ff]",
        classeFundoDaLinha({
          papel: c?.papel,
          selecionada: isSelected,
          zebraImpar,
        }),
        unread > 0 && !isSelected && "font-medium",
      )}
      aria-current={isSelected ? "true" : undefined}
    >
      <div className="relative shrink-0">
        <Avatar className="h-12 w-12">
          {/* Só monta a <img> quando existe arquivo: sem isso o browser pediria
              a rota para TODO contato da lista e levaria 404 em cada um sem
              foto — que é a maioria. O AvatarFallback do Radix já cobre o caso
              de a imagem não carregar, então as iniciais nunca somem. */}
          {c?.avatar_storage_path && !c?.is_anonymized ? (
            <AvatarImage
              src={`/api/v1/contacts/${c.id}/avatar`}
              alt=""
              className="object-cover"
            />
          ) : null}
          <AvatarFallback className="text-xs">
            {initials(displayName, phoneFallback)}
          </AvatarFallback>
        </Avatar>
        <span
          className={cn(
            "absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-background",
            dot,
          )}
          aria-hidden
        />
        {face ? <MarcaNaFoto face={face} /> : null}
      </div>

      <div className="min-w-0 flex-1">
        {queuePosition !== undefined && (
          <div className="mb-1 flex items-center gap-1.5">
            <span
              className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/10 px-1 text-[10px] font-medium tabular-nums text-primary"
              aria-label={`Posição ${queuePosition} na fila`}
            >
              {queuePosition}º
            </span>
            <span className="text-xs text-[var(--color-text-muted)]">
              {waitingLabel(conversation)}
            </span>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              "truncate text-base font-semibold leading-tight text-[var(--color-text)]",
              unread > 0 && "text-foreground",
              c?.is_anonymized && "italic text-muted-foreground",
            )}
          >
            {displayName}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="text-xs tabular-nums text-[var(--color-text-muted)]">{time}</span>
            {unread > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1677ff] px-1 text-[11px] font-semibold !text-white">
                {unread}
              </span>
            ) : null}
          </span>
        </div>

        <p className="mt-0.5 truncate text-sm leading-snug text-[var(--color-text-muted)]">
          {isAi ? <Robot size={12} weight="duotone" className="mr-1 inline" aria-hidden /> : null}
          {truncated ? <TextoWhatsapp texto={truncated} inline /> : "Sem mensagens"}
        </p>

        {meta ? (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {tempDot ? (
              <span className={cn("mr-1.5 inline-block h-1.5 w-1.5 rounded-full", tempDot)} aria-hidden />
            ) : null}
            {meta.etapa}
            {meta.passo ? (
              <>
                {meta.etapa ? " · " : null}
                <span className={meta.atrasado ? "text-destructive" : undefined}>
                  {meta.atrasado ? "atrasado" : meta.quando ?? meta.passo}
                </span>
              </>
            ) : meta.semPasso ? (
              <>
                {meta.etapa ? " · " : null}
                sem próximo passo
              </>
            ) : null}
          </p>
        ) : null}

        <div className="mt-1 flex flex-nowrap items-center gap-1 overflow-hidden">
          <SeloDaPessoa contact={c} />
          {visibleTags.map((t) => (
            <TagChip key={t} label={t} />
          ))}
          {overflow > 0 && (
            <span className="text-xs text-[var(--color-text-muted)]">+{overflow}</span>
          )}
          {mostrarAtendente && (
            <span className="text-xs text-[var(--color-text-muted)]" data-testid="lista-rotulo-dono">
              {rotuloDoDono({ viewerUserId: viewerUserId ?? "", comando }).texto}
            </span>
          )}
          {face ? (
            <ChipDoCanal face={face} detalhe={detalheDoNumero ?? detalheDoDirect} />
          ) : mostrarCanal && rotuloCanal ? (
            <span title={`Entrou por ${rotuloCanal}`}>{rotuloCanal}</span>
          ) : null}
          {c?.is_blocked && <StatusBadge tone="red">Bloqueado</StatusBadge>}
          {c?.is_anonymized && <StatusBadge tone="indigo">Anonimizado</StatusBadge>}
        </div>
      </div>
    </button>
  );
}
