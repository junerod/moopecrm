"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ShieldCheck, PencilSimple, DotsThree } from "@/lib/ui/icons";
import { StatusBadge } from "@/components/ds/StatusBadge";
import { TagChip } from "@/components/ds/TagChip";
import { formatarTelefone, iniciaisDoNome } from "@/lib/contacts/formatar-telefone";
import { TOM_DO_PAPEL } from "@/lib/inbox/tom-da-tag";
import { ImportarConversaButton } from "@/components/contacts/ImportarConversaButton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IndicadorDeCarga } from "@/components/feedback/IndicadorDeCarga";
import { Skeleton } from "@/components/ui/skeleton";
import { useContact } from "@/hooks/contacts/useContact";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { ROLE_RANK } from "@/lib/auth/types";
import { TimelineView } from "@/components/contacts/TimelineView";
import { EditContactDialog } from "@/components/contacts/EditContactDialog";
import { AnonymizeDialog } from "@/components/contacts/AnonymizeDialog";
import { PropostasDeDado } from "@/components/contacts/PropostasDeDado";
import { ConversaNoDossie } from "@/components/kanban/ConversaNoDossie";
import {
  rotuloDoContato,
  SEM_NOME,
  telefoneApresentavel,
} from "@/lib/contacts/rotulo-do-contato";
import { Contato360Comercial } from "@/components/contacts/Contato360Comercial";
import { FichaDoCliente } from "@/components/contacts/FichaDoCliente";
import { ROTULO_DO_PAPEL, ehPapelDoContato } from "@/lib/crm/papel-e-temperatura";

interface Props {
  contactId: string;
}

export function ContactDetailClient({ contactId }: Props) {
  const q = useContact(contactId);
  const { user, activeOrg } = useAuth();
  const [editOpen, setEditOpen] = useState(false);
  const [anonOpen, setAnonOpen] = useState(false);
  const [aba, setAba] = useState("overview");

  useEffect(() => {
    // Hash e query só existem no browser. Ler no render do servidor diverge da hidratação.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.location.hash === "#ficha") setAba("ficha");
    if (new URLSearchParams(window.location.search).get("editar") === "1") setEditOpen(true);
  }, []);

  if (q.isLoading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (q.isError || !q.data) {
    return (
      <div className="p-6">
        <Card className="p-6 text-center text-sm text-error-fg">
          Erro ao carregar contato.
        </Card>
      </div>
    );
  }

  const contact = q.data.data;
  const isAdmin =
    user.is_platform_admin ||
    (activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin);

  // Uma decisão, um lugar (lib/contacts/rotulo-do-contato.ts). Esta tela era
  // uma das DUAS que ignoravam o telefone: contato com número e sem nome
  // aparecia como "Sem nome" aqui e com o número no inbox.
  const displayName = rotuloDoContato(contact);
  const telefone = telefoneApresentavel(contact);
  const notify =
    typeof contact.source_metadata?.notify_name === "string"
      ? contact.source_metadata.notify_name.trim()
      : "";
  const cadastroVazio = displayName === SEM_NOME && !telefone;

  const telefoneFormatado = formatarTelefone(telefone);

  return (
    <div className="space-y-4 bg-[var(--color-bg)] p-6">
      <IndicadorDeCarga ativo={q.isFetching && !q.isLoading} rotulo="Atualizando contato…" />
      {contact.is_anonymized && (
        <div
          role="alert"
          className="sticky top-0 z-20 flex items-center gap-3 rounded-md border border-error-fg/30 bg-error-bg p-3 text-sm text-error-fg"
        >
          <ShieldCheck size={18} weight="duotone" aria-hidden />
          <span>
            Contato anonimizado (LGPD)
            {contact.anonymized_at &&
              ` em ${format(new Date(contact.anonymized_at), "dd/MM/yyyy", { locale: ptBR })}`}
            {" — edição bloqueada."}
          </span>
        </div>
      )}

      <header className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--moope-primary-bg)] text-base font-semibold text-[var(--moope-primary)]"
              aria-hidden
            >
              {iniciaisDoNome(displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight break-words text-[var(--moope-navy)]">
                  {displayName}
                </h1>
                {contact.qualificado ? (
                  <StatusBadge tone="teal">Qualificado</StatusBadge>
                ) : (
                  <StatusBadge tone="indigo">Ainda não</StatusBadge>
                )}
                {ehPapelDoContato(contact.papel) ? (
                  <StatusBadge tone={TOM_DO_PAPEL[contact.papel]}>
                    {ROTULO_DO_PAPEL[contact.papel]}
                  </StatusBadge>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--color-text-muted)]">
                {telefoneFormatado && <span className="tabular-nums">{telefoneFormatado}</span>}
                {contact.email && telefoneFormatado && <span>·</span>}
                {contact.email && <span>{contact.email}</span>}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {contact.tags.map((t) => (
                  <TagChip key={t} label={t} />
                ))}
                {contact.is_blocked && <StatusBadge tone="amber">Bloqueado</StatusBadge>}
                {contact.is_anonymized && <StatusBadge tone="red">Anonimizado</StatusBadge>}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {contact.conversa ? (
              <Button asChild className="min-h-11">
                <Link href={`/app/inbox?id=${contact.conversa.id}`}>Abrir conversa</Link>
              </Button>
            ) : null}
            {!contact.is_anonymized ? (
              <Button variant="outline" className="min-h-11" onClick={() => setEditOpen(true)}>
                <PencilSimple size={16} weight="bold" aria-hidden />
                Editar
              </Button>
            ) : null}
            <Button variant="outline" className="min-h-11" onClick={() => setAba("timeline")}>
              Histórico
            </Button>
            {!contact.is_anonymized && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11 min-w-11 px-2"
                    aria-label="Mais ações do contato"
                  >
                    <DotsThree size={18} weight="bold" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <div className="px-1 py-1">
                    <ImportarConversaButton
                      contact={contact}
                      jaTemFio={Boolean(contact.conversa)}
                    />
                  </div>
                  {isAdmin ? (
                    <DropdownMenuItem onClick={() => setAnonOpen(true)}>
                      Excluir cadastro
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {!contact.conversa ? <ConversaNoDossie conversa={contact.conversa} /> : null}

      {/* ANTES das abas, e não dentro de uma delas: é o único conteúdo desta
          tela que PEDE uma ação. Enterrado numa aba, viraria pendência que só
          quem já sabe que existe encontra — e a fila deixaria de ser fila.
          Some sozinho quando não há nada aguardando. */}
      {!contact.is_anonymized && (
        <PropostasDeDado
          contactId={contactId}
          podeDecidir={Boolean(activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.agent)}
          aoDecidir={() => void q.refetch()}
        />
      )}

      <Tabs value={aba} onValueChange={setAba}>
        <TabsList>
          <TabsTrigger value="ficha">Ficha</TabsTrigger>
          <TabsTrigger value="overview">Negócios</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="dados">Dados</TabsTrigger>
          {isAdmin && <TabsTrigger value="lgpd">LGPD</TabsTrigger>}
        </TabsList>

        <TabsContent value="ficha" className="mt-4 space-y-4">
          <FichaDoCliente
            contact={contact}
            podeEditar={Boolean(activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.agent) && !contact.is_anonymized}
            podeExcluir={Boolean(isAdmin)}
            onExcluir={() => setAnonOpen(true)}
            onVerHistorico={() => setAba("timeline")}
          />
          <Contato360Comercial contactId={contactId} />
        </TabsContent>

        <TabsContent value="overview" className="mt-4 space-y-3">
          {cadastroVazio && (
            <p className="text-sm text-muted-foreground">
              O WhatsApp ainda não entregou nome nem telefone deste contato
              — a conversa chegou com identidade temporária. Quando o
              número for conhecido, ele aparece aqui.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {contact.last_activity_at
              ? `Última atividade em ${format(new Date(contact.last_activity_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}.`
              : "Ainda sem atividade registrada."}
          </p>
          {contact.conversa?.preview ? (
            <p className="text-sm text-muted-foreground">
              Última mensagem: {contact.conversa.preview}
            </p>
          ) : null}
          <Contato360Comercial contactId={contactId} />
        </TabsContent>

        <TabsContent value="dados" className="mt-4">
          <Card className="p-4">
            <dl className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Nome</dt>
                <dd className="mt-1">{contact.name ?? (notify || "—")}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Display name</dt>
                <dd className="mt-1">{contact.display_name ?? (notify || "—")}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Email</dt>
                <dd className="mt-1">{contact.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Telefone</dt>
                <dd className="mt-1">{telefone || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Origem</dt>
                <dd className="mt-1">{contact.source}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Última atividade</dt>
                <dd className="mt-1">
                  {contact.last_activity_at
                    ? format(new Date(contact.last_activity_at), "dd/MM/yyyy HH:mm", {
                        locale: ptBR,
                      })
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Criado em</dt>
                <dd className="mt-1">
                  {format(new Date(contact.created_at), "dd/MM/yyyy", { locale: ptBR })}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Tags</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  {contact.tags.length === 0
                    ? "—"
                    : contact.tags.map((t) => (
                        <Badge key={t} variant="neutral">{t}</Badge>
                      ))}
                </dd>
              </div>
            </dl>
          </Card>
        </TabsContent>

        <TabsContent value="timeline" className="mt-4">
          <TimelineView contactId={contactId} />
        </TabsContent>

        {isAdmin && (
          <TabsContent value="lgpd" className="mt-4">
            <Card className="p-4 space-y-4">
              <div>
                <h2 className="text-lg font-semibold">Direito ao esquecimento (LGPD)</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  A anonimização é irreversível. Use somente após confirmação formal
                  do titular ou ordem judicial.
                </p>
              </div>
              {contact.is_anonymized ? (
                <p className="text-sm text-muted-foreground">
                  Este contato já foi anonimizado
                  {contact.anonymized_at &&
                    ` em ${format(new Date(contact.anonymized_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}`}
                  .
                </p>
              ) : (
                <Button variant="destructive" onClick={() => setAnonOpen(true)}>
                  Anonimizar contato
                </Button>
              )}
            </Card>
          </TabsContent>
        )}
      </Tabs>

      <EditContactDialog
        contact={contact}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <AnonymizeDialog
        contactId={contactId}
        open={anonOpen}
        onOpenChange={setAnonOpen}
      />
    </div>
  );
}
