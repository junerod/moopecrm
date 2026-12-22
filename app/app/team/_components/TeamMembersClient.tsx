"use client";
import { useState } from "react";
import { toast } from "sonner";

import { useTeamMembers, type TeamMember } from "@/hooks/team/useTeamMembers";
import { useConvitesPendentes } from "@/hooks/team/useConvitesPendentes";
import { useQueryClient } from "@tanstack/react-query";
import { useChangeRole } from "@/hooks/team/useChangeRole";
import { useRevokeMember } from "@/hooks/team/useRevokeMember";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DefinirSenhaDeMembroDialog } from "@/components/auth/DefinirSenhaDeMembroDialog";
import { AcessoDoMembroDialog } from "./AcessoDoMembroDialog";
import { FichaDoMembroDialog } from "./FichaDoMembroDialog";
import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { ROTULO_DA_CONCESSAO, ehConcessao } from "@/lib/auth/concessoes";
import { ROTULO_DO_PAPEL, type Role as PapelHumano } from "@/lib/auth/types";
import { ROLES, type Role } from "@/lib/schemas/team";
import { DotsThree } from "@/lib/ui/icons";

interface Props {
  currentUserId: string;
  canManage: boolean;
  podeDelegar: boolean;
}

export function TeamMembersClient({ currentUserId, canManage, podeDelegar }: Props) {
  const { data, isLoading, isError } = useTeamMembers();
  const convites = useConvitesPendentes({ enabled: canManage });
  const changeRole = useChangeRole();
  const revoke = useRevokeMember();
  const queryClient = useQueryClient();

  const [revokeDialog, setRevokeDialog] = useState<TeamMember | null>(null);
  const [senhaDialog, setSenhaDialog] = useState<TeamMember | null>(null);
  const [concessoesDialog, setConcessoesDialog] = useState<TeamMember | null>(null);
  const [fichaDialog, setFichaDialog] = useState<TeamMember | null>(null);
  const [senhaPending, setSenhaPending] = useState(false);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando…</p>;
  }
  if (isError) {
    return <p className="text-sm text-destructive">Erro ao carregar membros.</p>;
  }
  const members = data?.data ?? [];
  const pendentes = convites.data?.data ?? [];
  if (members.length === 0 && pendentes.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum membro ativo.</p>;
  }

  return (
    <>
      {pendentes.length > 0 ? (
        <div className="mb-4 rounded-md border">
          <div className="border-b px-4 py-3">
            <p className="text-sm font-medium">Aguardando aceite</p>
            <p className="text-xs text-muted-foreground">Estas pessoas já ocupam vaga. O convite vale 24 horas.</p>
          </div>
          <ul className="divide-y">
            {pendentes.map((convite) => (
              <li key={convite.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{convite.full_name ?? convite.email}</p>
                  <p className="text-xs text-muted-foreground">
                    {convite.email}
                    {convite.phone ? ` · ${convite.phone}` : ""}
                    {convite.job_title ? ` · ${convite.job_title}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      try {
                        const res = await apiClient.post<{
                          data: { accept_url: string; email_dispatched: boolean };
                        }>(`/api/v1/team/convites/${convite.id}/reenviar`, {});
                        toast.success(
                          res.data.email_dispatched
                            ? "Convite reenviado."
                            : "Link novo pronto. O e-mail não saiu desta instalação.",
                        );
                        await queryClient.invalidateQueries({ queryKey: ["team"] });
                      } catch (err) {
                        showApiError(err);
                      }
                    }}
                  >
                    Reenviar convite
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      try {
                        await apiClient.post(`/api/v1/team/convites/${convite.id}`, {});
                        toast.success("Convite cancelado. A vaga voltou.");
                        await queryClient.invalidateQueries({ queryKey: ["team"] });
                      } catch (err) {
                        showApiError(err);
                      }
                    }}
                  >
                    Cancelar convite
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pessoa</TableHead>
              <TableHead>Função</TableHead>
              <TableHead>Permissões</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Última atividade</TableHead>
              {canManage ? <TableHead className="w-[80px]" /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m.user_id}>
                <TableCell>
                  <div className="font-medium">{m.full_name ?? m.email ?? m.user_id.slice(0, 8)}</div>
                  {m.email ? (
                    <div className="text-xs text-muted-foreground">{m.email}</div>
                  ) : null}
                  {m.phone || m.job_title ? (
                    <div className="text-xs text-muted-foreground">
                      {[m.job_title, m.phone].filter(Boolean).join(" · ")}
                    </div>
                  ) : null}
                  {m.eh_responsavel ? (
                    <div className="mt-1 text-xs font-medium">Responsável · não ocupa vaga</div>
                  ) : (
                    <div className="mt-1 text-xs text-muted-foreground">Subusuário</div>
                  )}
                </TableCell>
                <TableCell>
                  {canManage && m.user_id !== currentUserId && !m.eh_responsavel ? (
                    <Select
                      value={m.role}
                      onValueChange={(v) =>
                        changeRole.mutate({ userId: m.user_id, role: v as Role })
                      }
                    >
                      <SelectTrigger
                        className="w-[130px]"
                        aria-label={`Papel de ${m.full_name ?? m.email ?? m.user_id}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROTULO_DO_PAPEL[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="secondary">{rotuloDaFuncao(m.role)}</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <PermissoesDaPessoa
                    role={m.role}
                    capabilities={m.capabilities ?? []}
                    acessoResumo={m.acesso_resumo}
                    personalizado={m.personalizado === true}
                    ehResponsavel={m.eh_responsavel === true}
                    podeAjustar={canManage && m.user_id !== currentUserId}
                    onAjustar={() => setConcessoesDialog(m)}
                  />
                </TableCell>
                <TableCell>
                  {m.accepted_at ? (
                    <Badge variant="default">Aceito</Badge>
                  ) : (
                    <Badge variant="outline">Pendente</Badge>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {m.last_sign_in_at
                    ? new Date(m.last_sign_in_at).toLocaleString("pt-BR")
                    : "—"}
                </TableCell>
                {canManage ? (
                  <TableCell>
                    {m.user_id !== currentUserId ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label="Ações">
                            <DotsThree size={20} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setFichaDialog(m)}>
                            Ficha
                          </DropdownMenuItem>
                          {!m.eh_responsavel ? (
                            <DropdownMenuItem onClick={() => setSenhaDialog(m)}>
                              Definir senha
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem onClick={() => setConcessoesDialog(m)}>
                            Permissões
                          </DropdownMenuItem>
                          {podeDelegar && !m.eh_responsavel && m.role === "admin" ? (
                            <DropdownMenuItem
                              onClick={async () => {
                                try {
                                  await apiClient.post(`/api/v1/team/${m.user_id}/responsavel`, {});
                                  toast.success("Responsável atualizado.");
                                  await queryClient.invalidateQueries({ queryKey: ["team"] });
                                } catch (err) {
                                  showApiError(err);
                                }
                              }}
                            >
                              Tornar responsável
                            </DropdownMenuItem>
                          ) : null}
                          {!m.eh_responsavel ? (
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setRevokeDialog(m)}
                            >
                              Revogar acesso
                            </DropdownMenuItem>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <span className="text-xs text-muted-foreground">você</span>
                    )}
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AcessoDoMembroDialog
        userId={concessoesDialog?.user_id ?? null}
        nome={concessoesDialog?.full_name ?? concessoesDialog?.email ?? "esta pessoa"}
        podeDelegar={podeDelegar}
        onClose={() => setConcessoesDialog(null)}
      />

      <FichaDoMembroDialog membro={fichaDialog} onClose={() => setFichaDialog(null)} />

      <DefinirSenhaDeMembroDialog
        open={!!senhaDialog}
        onClose={() => setSenhaDialog(null)}
        titulo="Definir senha"
        descricao={`Nova senha para ${senhaDialog?.email ?? senhaDialog?.full_name ?? "este membro"}.`}
        pending={senhaPending}
        onConfirm={async (password, password_confirm) => {
          if (!senhaDialog) return;
          setSenhaPending(true);
          try {
            await apiClient.post(`/api/v1/team/${senhaDialog.user_id}/password`, {
              password,
              password_confirm,
            });
            toast.success("Senha definida. A pessoa troca de novo no próximo login.");
            setSenhaDialog(null);
          } catch (err) {
            showApiError(err);
          } finally {
            setSenhaPending(false);
          }
        }}
      />

      <Dialog open={!!revokeDialog} onOpenChange={(o) => !o && setRevokeDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revogar acesso</DialogTitle>
            <DialogDescription>
              {revokeDialog?.email ?? revokeDialog?.user_id} perderá acesso ao tenant. Esta ação
              pode ser desfeita reconvidando o membro.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRevokeDialog(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={revoke.isPending}
              onClick={async () => {
                if (!revokeDialog) return;
                try {
                  await revoke.mutateAsync(revokeDialog.user_id);
                  toast.success("Acesso revogado.");
                  setRevokeDialog(null);
                } catch {
                  /* showApiError already triggered by the hook */
                }
              }}
            >
              Revogar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function rotuloDaFuncao(role: string): string {
  if (role in ROTULO_DO_PAPEL) return ROTULO_DO_PAPEL[role as PapelHumano];
  return role;
}

function PermissoesDaPessoa({
  role,
  capabilities,
  acessoResumo,
  personalizado,
  ehResponsavel,
  podeAjustar,
  onAjustar,
}: {
  role: string;
  capabilities: string[];
  acessoResumo?: string;
  personalizado: boolean;
  ehResponsavel: boolean;
  podeAjustar: boolean;
  onAjustar: () => void;
}) {
  const extras = capabilities.filter(ehConcessao);
  return (
    <div className="space-y-1">
      {ehResponsavel ? (
        <p className="text-sm">Vê e opera a empresa.</p>
      ) : personalizado && acessoResumo ? (
        <p className="text-sm">{acessoResumo}</p>
      ) : role === "admin" ? (
        <p className="text-sm">Administra a empresa.</p>
      ) : extras.length === 0 ? (
        <p className="text-sm text-muted-foreground">Como a função.</p>
      ) : (
        extras.map((chave) => (
          <p key={chave} className="text-sm">
            {ROTULO_DA_CONCESSAO[chave].titulo}
          </p>
        ))
      )}
      {podeAjustar ? (
        <Button type="button" variant="outline" size="sm" onClick={onAjustar}>
          Permissões
        </Button>
      ) : null}
    </div>
  );
}
