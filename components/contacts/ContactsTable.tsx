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
        className="inline-flex items-center gap-1 text-white"
        onClick={() => onSort(coluna)}
        aria-sort={ativo ? (orderDir === "asc" ? "ascending" : "descending") : "none"}
      >
        {label}
        {ativo ? (orderDir === "asc" ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
}

export function ContactsTable({ contacts, orderBy, orderDir, onSort }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] border-collapse text-sm">
        <thead className="bg-[#0b1f3a] text-xs uppercase tracking-wide text-white">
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
                  i % 2 === 0 ? "bg-white" : "bg-[#f4f7fb]",
                )}
              >
                <td className="px-3 py-3">
                  <Link href={`/app/contacts/${c.id}`} className="flex items-center gap-2">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-[#e8f1ff] text-xs font-semibold text-[#1677ff]">
                        {iniciaisDoNome(nome)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-semibold text-[#0b1f3a]">{nome}</span>
                  </Link>
                  {c.tags.length > 0 ? (
                    <div className="mt-1 flex flex-wrap gap-1 pl-11">
                      {c.tags.slice(0, 2).map((t) => (
                        <TagChip key={t} label={t} />
                      ))}
                    </div>
                  ) : null}
                </td>
                <td className="px-3 py-3 tabular-nums text-[#0b1f3a]">{telefone || "—"}</td>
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
                  <div className="flex items-center justify-end gap-1">
                    <Button asChild size="sm" variant="outline" className="h-8">
                      <Link href={`/app/contacts/${c.id}?editar=1`}>
                        <PencilSimple size={14} weight="bold" aria-hidden />
                        Editar
                      </Link>
                    </Button>
                    {c.conversa ? (
                      <Button asChild size="sm" className="h-8">
                        <Link href={`/app/inbox?id=${c.conversa.id}`} aria-label={`Abrir conversa com ${nome}`}>
                          Conversa
                        </Link>
                      </Button>
                    ) : (
                      <Button asChild size="sm" variant="outline" className="h-8">
                        <Link href={`/app/contacts/${c.id}`}>Ficha</Link>
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost" className="h-8 w-8 px-0" aria-label={`Mais ações para ${nome}`}>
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
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
