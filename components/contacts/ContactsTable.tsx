"use client";
import Link from "next/link";
import { format, formatRelative, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DotsThree, PencilSimple } from "@/lib/ui/icons";
import { ImportarConversaButton } from "@/components/contacts/ImportarConversaButton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ContactOrderBy } from "@/lib/schemas/contacts";
import type { Contact } from "@/lib/types/contacts";
import { formatarTelefone, iniciaisDoNome } from "@/lib/contacts/formatar-telefone";
import { rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { ROTULO_DO_PAPEL, ehPapelDoContato } from "@/lib/crm/papel-e-temperatura";
import { StatusBadge } from "@/components/ds/StatusBadge";
import { TagChip } from "@/components/ds/TagChip";
import { TOM_DO_PAPEL } from "@/lib/inbox/tom-da-tag";
import { cn } from "@/lib/utils";

interface Props {
  contacts: Contact[];
  orderBy: ContactOrderBy;
  orderDir: "asc" | "desc";
  onSort: (column: ContactOrderBy) => void;
  podeEditar?: boolean;
  podeConversar?: boolean;
}

function displayName(c: Contact): string {
  return rotuloDoContato(c);
}

function formatUltimaAtividade(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (isToday(d) || isYesterday(d)) {
    return formatRelative(d, now, { locale: ptBR });
  }
  return format(d, "dd/MM/yyyy", { locale: ptBR });
}

const BOTAO_PRIMARIO =
  "inline-flex h-11 items-center justify-center rounded-xl bg-[#1677ff] px-3 text-sm font-semibold !text-white";
const BOTAO_SECUNDARIO =
  "inline-flex h-11 items-center justify-center gap-1 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-text)]";

function origemDe(source: string): string {
  if (source === "whatsapp") return "WhatsApp";
  if (source === "instagram") return "Instagram";
  if (source === "moope") return "MOOPE";
  if (source === "import_csv") return "CSV";
  return "Cadastro";
}

function Cabecalho({
  coluna,
  label,
  orderBy,
  orderDir,
  onSort,
}: {
  coluna: ContactOrderBy;
  label: string;
  orderBy: ContactOrderBy;
  orderDir: "asc" | "desc";
  onSort: (column: ContactOrderBy) => void;
}) {
  const ativo = orderBy === coluna;
  return (
    <th className="px-3 py-3 text-left font-semibold">
      <button
        type="button"
        className="inline-flex items-center gap-1 !text-white"
        onClick={() => onSort(coluna)}
        aria-sort={ativo ? (orderDir === "asc" ? "ascending" : "descending") : "none"}
      >
        {label}
        {ativo ? (orderDir === "asc" ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
}

function AcoesDoContato({
  c,
  nome,
  podeEditar,
  podeConversar,
}: {
  c: Contact;
  nome: string;
  podeEditar: boolean;
  podeConversar: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {podeEditar ? (
        <Link href={`/app/contacts/${c.id}?editar=1`} className={BOTAO_SECUNDARIO}>
          <PencilSimple size={14} weight="bold" aria-hidden />
          Editar
        </Link>
      ) : null}
      {podeConversar && c.conversa ? (
        <Link
          href={`/app/inbox?id=${c.conversa.id}`}
          aria-label={`Abrir conversa com ${nome}`}
          className={BOTAO_PRIMARIO}
        >
          Conversa
        </Link>
      ) : (
        <Link href={`/app/contacts/${c.id}`} className={BOTAO_SECUNDARIO}>
          Ficha
        </Link>
      )}
      {podeConversar ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-11 w-11 !text-[var(--color-text)]"
              aria-label={`Mais ações para ${nome}`}
            >
              <DotsThree size={18} weight="bold" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/app/contacts/${c.id}`}>Abrir ficha</Link>
            </DropdownMenuItem>
            <div className="px-1 py-1">
              <ImportarConversaButton contact={c} compact jaTemFio={Boolean(c.conversa)} />
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

export function ContactsTable({
  contacts,
  orderBy,
  orderDir,
  onSort,
  podeEditar = true,
  podeConversar = true,
}: Props) {
  return (
    <>
    <ul className="flex flex-col gap-3 md:hidden">
      {contacts.map((c) => {
        const nome = displayName(c);
        const telefone = formatarTelefone(c.phone_number);
        return (
          <li
            key={c.id}
            className="rounded-2xl bg-[var(--color-surface)] p-4 text-[var(--color-text)] ring-1 ring-[var(--color-border)]"
          >
            <Link href={`/app/contacts/${c.id}`} className="flex items-center gap-3">
              <Avatar className="h-11 w-11">
                <AvatarFallback className="bg-[#e8f1ff] text-sm font-semibold !text-[#1677ff]">
                  {iniciaisDoNome(nome)}
                </AvatarFallback>
              </Avatar>
              <span className="text-base font-semibold text-[var(--color-text)]">{nome}</span>
            </Link>
            <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Telefone</dt>
                <dd className="mt-0.5 tabular-nums text-[var(--color-text)]">{telefone || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">E-mail</dt>
                <dd className="mt-0.5 break-all text-[var(--color-text)]">{c.email || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Canal</dt>
                <dd className="mt-0.5">{origemDe(c.source)}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Quando</dt>
                <dd className="mt-0.5 text-[var(--color-text)]">
                  {c.last_activity_at ? formatUltimaAtividade(c.last_activity_at) : "—"}
                </dd>
              </div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-1">
              {c.qualificado ? (
                <StatusBadge tone="teal">Qualificado</StatusBadge>
              ) : (
                <StatusBadge tone="amber">Ainda não</StatusBadge>
              )}
              {ehPapelDoContato(c.papel) ? (
                <StatusBadge tone={TOM_DO_PAPEL[c.papel]}>{ROTULO_DO_PAPEL[c.papel]}</StatusBadge>
              ) : null}
              {c.is_blocked ? <StatusBadge tone="red">Bloqueado</StatusBadge> : null}
            </div>
            <p className="mt-2 text-sm text-[var(--color-text)]">{c.conversa?.preview || "Sem conversa"}</p>
            <div className="mt-3">
              <AcoesDoContato c={c} nome={nome} podeEditar={podeEditar} podeConversar={podeConversar} />
            </div>
          </li>
        );
      })}
    </ul>
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[980px] border-collapse text-sm">
        <thead className="bg-[var(--faixa)] text-xs uppercase tracking-wide text-white">
          <tr>
            <Cabecalho coluna="display_name" label="Pessoa" orderBy={orderBy} orderDir={orderDir} onSort={onSort} />
            <Cabecalho coluna="phone_number" label="Telefone" orderBy={orderBy} orderDir={orderDir} onSort={onSort} />
            <Cabecalho coluna="email" label="E-mail" orderBy={orderBy} orderDir={orderDir} onSort={onSort} />
            <th className="px-3 py-3 text-left font-semibold">Canal</th>
            <th className="px-3 py-3 text-left font-semibold">Estado</th>
            <th className="px-3 py-3 text-left font-semibold">Última mensagem</th>
            <Cabecalho coluna="last_activity_at" label="Quando" orderBy={orderBy} orderDir={orderDir} onSort={onSort} />
            <th className="px-3 py-3 text-right font-semibold">Ações</th>
          </tr>
        </thead>
        <tbody>
          {contacts.map((c, i) => {
            const nome = displayName(c);
            const telefone = formatarTelefone(c.phone_number);
            return (
              <tr
                key={c.id}
                className={cn(
                  "border-b border-[var(--color-border)]",
                  i % 2 === 0 ? "bg-[var(--color-surface)]" : "bg-[var(--color-surface-elevated)]",
                )}
              >
                <td className="px-3 py-3">
                  <Link href={`/app/contacts/${c.id}`} className="flex items-center gap-2">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-[#e8f1ff] text-xs font-semibold !text-[#1677ff]">
                        {iniciaisDoNome(nome)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-semibold text-[var(--color-text)]">{nome}</span>
                  </Link>
                  {c.tags.length > 0 ? (
                    <div className="mt-1 flex flex-wrap gap-1 pl-11">
                      {c.tags.slice(0, 2).map((t) => (
                        <TagChip key={t} label={t} />
                      ))}
                    </div>
                  ) : null}
                </td>
                <td className="px-3 py-3 tabular-nums text-[var(--color-text)]">{telefone || "—"}</td>
                <td className="max-w-[180px] truncate px-3 py-3 text-[var(--color-text-muted)]">
                  {c.email || "—"}
                </td>
                <td className="px-3 py-3">
                  <StatusBadge tone={c.source === "instagram" ? "violet" : "blue"}>
                    {origemDe(c.source)}
                  </StatusBadge>
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1">
                    {c.qualificado ? (
                      <StatusBadge tone="teal">Qualificado</StatusBadge>
                    ) : (
                      <StatusBadge tone="amber">Ainda não</StatusBadge>
                    )}
                    {ehPapelDoContato(c.papel) ? (
                      <StatusBadge tone={TOM_DO_PAPEL[c.papel]}>{ROTULO_DO_PAPEL[c.papel]}</StatusBadge>
                    ) : null}
                    {c.is_blocked ? <StatusBadge tone="red">Bloqueado</StatusBadge> : null}
                  </div>
                </td>
                <td className="max-w-[240px] truncate px-3 py-3 text-[var(--color-text)]">
                  {c.conversa?.preview || "Sem conversa"}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-[var(--color-text-muted)]">
                  {c.last_activity_at ? formatUltimaAtividade(c.last_activity_at) : "—"}
                </td>
                <td className="px-3 py-3">
                  <AcoesDoContato c={c} nome={nome} podeEditar={podeEditar} podeConversar={podeConversar} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    </>
  );
}
