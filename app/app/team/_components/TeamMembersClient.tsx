"use client";
import { useState } from "react";
import { toast } from "sonner";

import { useTeamMembers, type TeamMember } from "@/hooks/team/useTeamMembers";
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
import { ConcessoesDoMembroDialog } from "./ConcessoesDoMembroDialog";
import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { ROTULO_DA_CONCESSAO, ehConcessao } from "@/lib/auth/concessoes";
import { ROTULO_DO_PAPEL, type Role as PapelHumano } from "@/lib/auth/types";
import { ROLES, type Role } from "@/lib/schemas/team";
import { DotsThree } from "@/lib/ui/icons";

interface Props {
  currentUserId: string;
  canManage: boolean;
}

export function TeamMembersClient({ currentUserId, canManage }: Props) {
  const { data, isLoading, isError } = useTeamMembers();
  const changeRole = useChangeRole();
  const revoke = useRevokeMember();

  const [revokeDialog, setRevokeDialog] = useState<TeamMember | null>(null);
  const [senhaDialog, setSenhaDialog] = useState<TeamMember | null>(null);
  const [concessoesDialog, setConcessoesDialog] = useState<TeamMember | null>(null);
  const [senhaPending, setSenhaPending] = useState(false);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando…</p>;
  }
  if (isError) {
    return <p className="text-sm text-destructive">Erro ao carregar membros.</p>;
  }
  const members = data?.data ?? [];
  if (members.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum membro ativo.</p>;
  }

  return (
    <>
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
                  {m.eh_responsavel ? (
                    <div className="mt-1 text-xs font-medium">Responsável · não ocupa vaga</div>
                  ) : (
                    <div className="mt-1 text-xs text-muted-foreground">Subusuário</div>
                  )}
                </TableCell>
                <TableCell>
                  {canManage && m.user_id !== currentUserId ? (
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
                          <DropdownMenuItem onClick={() => setSenhaDialog(m)}>
                            Definir senha
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setConcessoesDialog(m)}>
                            Permissões
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setRevokeDialog(m)}
                          >
                            Revogar acesso
                          </DropdownMenuItem>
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

      <ConcessoesDoMembroDialog
        userId={concessoesDialog?.user_id ?? null}
        nome={concessoesDialog?.full_name ?? concessoesDialog?.email ?? "esta pessoa"}
        onClose={() => setConcessoesDialog(null)}
      />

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
  podeAjustar,
  onAjustar,
}: {
  role: string;
  capabilities: string[];
  podeAjustar: boolean;
  onAjustar: () => void;
}) {
  const extras = capabilities.filter(ehConcessao);
  return (
    <div className="space-y-1">
      {role === "admin" ? (
        <p className="text-sm">Administra a empresa.</p>
      ) : extras.length === 0 ? (
        <p className="text-sm text-muted-foreground">Só a função.</p>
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
