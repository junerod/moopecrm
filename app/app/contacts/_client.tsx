"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";
import { Plus, MagnifyingGlass, UploadSimple, ArrowsClockwise, DotsThree, Users } from "@/lib/ui/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSincronizarContatosDoAparelho } from "@/hooks/channels/useSincronizarContatosDoAparelho";
import { useContactList } from "@/hooks/contacts/useContactList";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useMeuAcesso } from "@/hooks/team/useMeuAcesso";
import { podeOperarNaPratica, podeVerModulo } from "@/lib/auth/acesso";
import { AppIcon } from "@/components/ds/AppIcon";
import { ChipFiltro, FaixaDeIndicadores } from "@/components/ds/FaixaOperacional";
import { PageHeader } from "@/components/ds/PageHeader";
import { ContactsTable } from "@/components/contacts/ContactsTable";
import { NewContactDialog } from "@/components/contacts/NewContactDialog";
import { ImportContactsDialog } from "@/components/contacts/ImportContactsDialog";
import { IndicadorDeCarga } from "@/components/feedback/IndicadorDeCarga";
import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { EmptyContacts } from "@/components/empty";
import type { ContactOrderBy } from "@/lib/schemas/contacts";

const ORIGENS = [
  { value: undefined, label: "Todas as origens" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "manual", label: "Cadastro" },
  { value: "moope", label: "MOOPE" },
  { value: "import_csv", label: "CSV" },
] as const;

const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;

export function ContactsListClient() {
  const router = useRouter();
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
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState<string | undefined>(undefined);
  const [source, setSource] = useState<string | undefined>(undefined);
  const [qualificado, setQualificado] = useState<"true" | "false" | undefined>(undefined);
  const [soSemConversa, setSoSemConversa] = useState(false);
  const [abrindoFicha, setAbrindoFicha] = useState(false);
  const [orderBy, setOrderBy] = useState<ContactOrderBy>("last_activity_at");
  const [orderDir, setOrderDir] = useState<"asc" | "desc">("desc");
  const [limit, setLimit] = useState<number>(100);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const filters = useMemo(
    () => ({ search, tag, source, qualificado, order_by: orderBy, order_dir: orderDir, limit }),
    [search, tag, source, qualificado, orderBy, orderDir, limit],
  );

  async function abrirFichaNova() {
    setAbrindoFicha(true);
    try {
      const res = await apiClient.post<{ data: { contact: { id: string } } }>(
        "/api/v1/contacts",
        { source: "manual" },
      );
      const id = res.data.contact?.id;
      if (!id) {
        toast.error("A ficha foi criada, mas não deu para abri-la.");
        return;
      }
      router.push(`/app/contacts/${id}#ficha`);
    } catch (err) {
      showApiError(err);
    } finally {
      setAbrindoFicha(false);
    }
  }
  const q = useContactList(filters);
  const { whatsappNoAr, atualizando, atualizarAgora } =
    useSincronizarContatosDoAparelho(true);

  const allContacts = useMemo(
    () => q.data?.pages.flatMap((p) => p.data) ?? [],
    [q.data],
  );

  const visiveis = useMemo(
    () => (soSemConversa ? allContacts.filter((c) => !c.conversa) : allContacts),
    [allContacts, soSemConversa],
  );
  const contagem = useMemo(
    () => ({
      lista: allContacts.length,
      qualificados: allContacts.filter((c) => c.qualificado).length,
      ainda: allContacts.filter((c) => !c.qualificado).length,
      semConversa: allContacts.filter((c) => !c.conversa).length,
    }),
    [allContacts],
  );

  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of allContacts) for (const t of c.tags) set.add(t);
    return Array.from(set).sort();
  }, [allContacts]);

  const handleSort = useCallback(
    (column: ContactOrderBy) => {
      if (column === orderBy) {
        setOrderDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setOrderBy(column);
        setOrderDir(column === "display_name" ? "asc" : "desc");
      }
    },
    [orderBy],
  );

  return (
    <div className="space-y-4 bg-[var(--color-bg)] p-4 sm:p-6">
      <PageHeader
        icon={<AppIcon icon={Users} tone="teal" size="lg" />}
        titulo="Contatos"
        descricao="Pessoas da operação. Busque, filtre quem já está qualificado e abra a ficha."
        acoes={
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <AjudaDaTela
            testid="ajuda-contatos"
            titulo="Como achar uma pessoa"
            texto="A lista é de quem já entrou em contato. No computador as colunas ficam lado a lado. No celular a mesma pessoa vira um cartão, com telefone, e-mail, canal e a última mensagem."
            passos={[
              "Toque nos cartões coloridos para filtrar: todos, qualificados, ainda não qualificados ou sem conversa.",
              "As pílulas de origem separam WhatsApp, Instagram, cadastro, MOOPE e CSV.",
              "Conversa abre a caixa. Ficha abre o cadastro completo.",
              "Nova ficha cria um cadastro em branco. Nada é obrigatório.",
            ]}
            capitulo="contatos"
          />
          {operaContatos ? (
            <>
          <Button
            onClick={() => void abrirFichaNova()}
            className="min-h-11 md:min-h-9"
            variant="outline"
            disabled={abrindoFicha}
          >
            {abrindoFicha ? "Abrindo…" : "Nova ficha"}
          </Button>
          <Button onClick={() => setCreateOpen(true)} className="min-h-11 md:min-h-9">
            <Plus size={16} weight="bold" aria-hidden />
            <span>Novo contato</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="min-h-11 min-w-11 px-2 md:min-h-9"
                aria-label="Mais ações de contatos"
              >
                <DotsThree size={18} weight="bold" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {whatsappNoAr ? (
                <DropdownMenuItem
                  disabled={atualizando}
                  onClick={() => void atualizarAgora()}
                >
                  <ArrowsClockwise
                    size={16}
                    weight="bold"
                    className={atualizando ? "animate-spin" : undefined}
                    aria-hidden
                  />
                  {atualizando ? "Trazendo…" : "Atualizar do aparelho"}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={() => setImportOpen(true)}>
                <UploadSimple size={16} weight="bold" aria-hidden />
                Importar CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
            </>
          ) : null}
        </div>
        }
      />

      <FaixaDeIndicadores
        itens={[
          {
            id: "lista",
            valor: contagem.lista,
            rotulo: "Nesta lista",
            tom: "navy",
            ativo: !qualificado && !soSemConversa,
            onClick: () => {
              setQualificado(undefined);
              setSoSemConversa(false);
            },
          },
          {
            id: "qualificados",
            valor: contagem.qualificados,
            rotulo: "Qualificados",
            tom: "teal",
            ativo: qualificado === "true",
            onClick: () => {
              setQualificado("true");
              setSoSemConversa(false);
            },
          },
          {
            id: "ainda",
            valor: contagem.ainda,
            rotulo: "Ainda não",
            tom: "amber",
            ativo: qualificado === "false",
            onClick: () => {
              setQualificado("false");
              setSoSemConversa(false);
            },
          },
          {
            id: "sem",
            valor: contagem.semConversa,
            rotulo: "Sem conversa",
            tom: "blue",
            ativo: soSemConversa,
            onClick: () => {
              setQualificado(undefined);
              setSoSemConversa(true);
            },
          },
        ]}
      />

      <div className="flex gap-2 overflow-x-auto pb-1" data-testid="filtro-qualificado">
        {ORIGENS.map((origem) => (
          <ChipFiltro
            key={origem.label}
            ativo={source === origem.value}
            onClick={() => setSource(origem.value)}
          >
            {origem.label}
          </ChipFiltro>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <MagnifyingGlass
            size={16}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Buscar por nome, email ou telefone…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 w-full pl-8"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={tagOptions.length === 0}>
              {tag ? `Tag: ${tag}` : "Tag: todas"}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Tag</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setTag(undefined)}>Todas</DropdownMenuItem>
            {tagOptions.map((t) => (
              <DropdownMenuItem key={t} onClick={() => setTag(t)}>
                {t}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              {limit} por página
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Itens por página</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {PAGE_SIZE_OPTIONS.map((n) => (
              <DropdownMenuItem key={n} onClick={() => setLimit(n)}>
                {n}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {(search || tag || source || qualificado) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput("");
              setSearch("");
              setTag(undefined);
              setSource(undefined);
              setQualificado(undefined);
              setSoSemConversa(false);
            }}
          >
            Limpar filtros
          </Button>
        )}
      </div>

      <IndicadorDeCarga
        ativo={(q.isFetching && !q.isLoading && !q.isFetchingNextPage) || atualizando}
        rotulo={atualizando ? "Trazendo contatos do aparelho…" : "Atualizando contatos…"}
      />

      {q.isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <Card className="p-6 text-center">
          <p className="text-sm text-error-fg">Erro ao carregar contatos.</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => q.refetch()}
          >
            Tentar novamente
          </Button>
        </Card>
      ) : visiveis.length === 0 ? (
        <Card className="p-2">
          <EmptyContacts />
          {whatsappNoAr && (
            <p className="px-6 pb-4 text-center text-sm text-muted-foreground">
              O WhatsApp está conectado — a lista está vindo do aparelho. Não
              precisa esperar o cliente escrever.
            </p>
          )}
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden overflow-x-hidden">
            <ContactsTable
              contacts={visiveis}
              orderBy={orderBy}
              orderDir={orderDir}
              onSort={handleSort}
              podeEditar={operaContatos}
              podeConversar={veAtendimento}
            />
          </Card>
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {visiveis.length} contato{visiveis.length === 1 ? "" : "s"}
              {q.hasNextPage ? " carregados — há mais resultados" : ""}
            </p>
            {q.hasNextPage && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => q.fetchNextPage()}
                disabled={q.isFetchingNextPage}
              >
                {q.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
              </Button>
            )}
          </div>
        </>
      )}

      <NewContactDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ImportContactsDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
