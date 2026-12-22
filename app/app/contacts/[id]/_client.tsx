"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { ShieldCheck, PencilSimple, DotsThree } from "@/lib/ui/icons";
import { StatusBadge } from "@/components/ds/StatusBadge";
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
import { useMeuAcesso } from "@/hooks/team/useMeuAcesso";
import { podeOperarNaPratica, podeVerModulo } from "@/lib/auth/acesso";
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

const abaContato =
  "h-11 shrink-0 rounded-full border border-[var(--color-border-strong)] !bg-[var(--color-surface)] px-4 !text-[var(--color-text)] data-[state=active]:!border-[#1677ff] data-[state=active]:!bg-[#1677ff] data-[state=active]:!text-white data-[state=active]:shadow-none";

interface Props {
  contactId: string;
}

export function ContactDetailClient({ contactId }: Props) {
  const q = useContact(contactId);
  const { user, activeOrg } = useAuth();
  const acesso = useMeuAcesso().data?.data ?? null;
  const operaContatos = podeOperarNaPratica(acesso, "contatos", {
    platformAdmin: user.is_platform_admin,
    role: activeOrg?.role ?? null,
    minRole: "agent",
  });
  const veAtendimento = podeVerModulo(acesso, "atendimento", {
    platformAdmin: user.is_platform_admin,
    role: activeOrg?.role ?? null,
    minRole: "agent",
  });
  const [editOpen, setEditOpen] = useState(false);
  const [anonOpen, setAnonOpen] = useState(false);
  const [aba, setAba] = useState("ficha");

  useEffect(() => {
    // Hash e query só existem no browser. Ler no render do servidor diverge da hidratação.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.location.hash === "#ficha") setAba("ficha");
    if (new URLSearchParams(window.location.search).get("editar") === "1") setAba("ficha");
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
    <div className="space-y-4 bg-[var(--color-bg)] p-4 sm:p-6">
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

      <header className="rounded-2xl bg-[var(--faixa)] p-4 text-white shadow-sm ring-1 ring-white/15 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-base font-semibold"
              aria-hidden
            >
              {iniciaisDoNome(displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words text-2xl font-semibold tracking-tight !text-white">
                  {displayName}
                </h1>
                {contact.qualificado ? (
                  <span className="rounded-full bg-[#0f766e] px-2.5 py-0.5 text-xs font-semibold">Qualificado</span>
                ) : (
                  <span className="rounded-full bg-[#b45309] px-2.5 py-0.5 text-xs font-semibold">Ainda não</span>
                )}
                {ehPapelDoContato(contact.papel) ? (
                  <StatusBadge tone={TOM_DO_PAPEL[contact.papel]}>
                    {ROTULO_DO_PAPEL[contact.papel]}
                  </StatusBadge>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm !text-white/80">
                {telefoneFormatado && <span className="tabular-nums">{telefoneFormatado}</span>}
                {contact.email && telefoneFormatado && <span>·</span>}
                {contact.email && <span>{contact.email}</span>}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {contact.tags.map((t) => (
                  <span key={t} className="rounded-full bg-white/15 px-2 py-0.5 text-xs">
                    {t}
                  </span>
                ))}
                {contact.is_blocked && <StatusBadge tone="amber">Bloqueado</StatusBadge>}
                {contact.is_anonymized && <StatusBadge tone="red">Anonimizado</StatusBadge>}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {contact.conversa && veAtendimento ? (
              <Button asChild className="h-11 !bg-white !text-[#0b1f3a] hover:!bg-white/90">
                <Link href={`/app/inbox?id=${contact.conversa.id}`}>Abrir conversa</Link>
              </Button>
            ) : null}
            <Button
              variant="outline"
              className="h-11 !border-white/40 !bg-transparent !text-white hover:!bg-white/10 hover:!text-white"
              onClick={() => setAba("ficha")}
            >
              Cadastro
            </Button>
            <Button
              variant="outline"
              className="h-11 !border-white/40 !bg-transparent !text-white hover:!bg-white/10 hover:!text-white"
              onClick={() => setAba("timeline")}
            >
              Histórico
            </Button>
            {!contact.is_anonymized && operaContatos ? (
              <Button
                variant="outline"
                className="h-11 !border-white/40 !bg-transparent !text-white hover:!bg-white/10 hover:!text-white"
                onClick={() => setEditOpen(true)}
              >
                <PencilSimple size={16} weight="bold" aria-hidden />
                Tags
              </Button>
            ) : null}
            {!contact.is_anonymized && (operaContatos || isAdmin) ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11 min-w-11 px-2 !text-white hover:!bg-white/10 hover:!text-white"
                    aria-label="Mais ações do contato"
                  >
                    <DotsThree size={18} weight="bold" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {operaContatos ? (
                    <div className="px-1 py-1">
                      <ImportarConversaButton
                        contact={contact}
                        jaTemFio={Boolean(contact.conversa)}
                      />
                    </div>
                  ) : null}
                  {isAdmin ? (
                    <DropdownMenuItem onClick={() => setAnonOpen(true)}>
                      Excluir cadastro
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            <AjudaDaTela
              tom="faixa"
              testid="ajuda-ficha"
              titulo="O que tem nesta ficha"
              texto="O cadastro é a página. Nome, telefone, endereço e o que a pessoa comprou ficam na ficha. O botão Tags muda o nome, o telefone, o e-mail e as etiquetas — não substitui o cadastro."
              passos={[
                "Cadastro mostra os dados e grava o que você preencher. Nada aqui é obrigatório.",
                "Histórico é a linha do tempo do que já aconteceu com esta pessoa.",
                "Abrir conversa leva para a caixa, na conversa desta pessoa.",
                "O menu Mais importa a conversa antiga do aparelho. O administrador também pode excluir o cadastro.",
              ]}
              capitulo="contatos"
            />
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
          podeDecidir={operaContatos}
          aoDecidir={() => void q.refetch()}
        />
      )}

      <Tabs value={aba} onValueChange={setAba}>
        <TabsList className="flex h-auto w-full justify-start gap-2 overflow-x-auto bg-transparent p-0">
          <TabsTrigger value="ficha" className={abaContato}>Ficha</TabsTrigger>
          <TabsTrigger value="overview" className={abaContato}>Negócios</TabsTrigger>
          <TabsTrigger value="timeline" className={abaContato}>Timeline</TabsTrigger>
          <TabsTrigger value="dados" className={abaContato}>Dados</TabsTrigger>
          {isAdmin && <TabsTrigger value="lgpd" className={abaContato}>LGPD</TabsTrigger>}
        </TabsList>

        <TabsContent value="ficha" className="mt-4 space-y-4">
          <FichaDoCliente
            contact={contact}
            podeEditar={operaContatos && !contact.is_anonymized}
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
