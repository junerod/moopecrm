"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api/client";
import type { TeamMember } from "@/hooks/team/useTeamMembers";

interface Props {
  membro: TeamMember | null;
  onClose: () => void;
}

export function FichaDoMembroDialog({ membro, onClose }: Props) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [address, setAddress] = useState("");
  const [pending, setPending] = useState(false);
  const [historico, setHistorico] = useState<Array<{ id: string; action: string; created_at: string }>>([]);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!membro) return;
    setFullName(membro.full_name ?? "");
    setPhone(membro.phone ?? "");
    setJobTitle(membro.job_title ?? "");
    setAddress(membro.address ?? "");
    void apiClient
      .get<{ data: Array<{ id: string; action: string; created_at: string }> }>(
        `/api/v1/team/${membro.user_id}/historico`,
      )
      .then((res) => setHistorico(res.data))
      .catch(() => setHistorico([]));
  }, [membro]);

  async function salvar() {
    if (!membro) return;
    if (fullName.trim().length < 2 || phone.replace(/\D/g, "").length < 8 || jobTitle.trim().length < 2) {
      toast.error("Informe nome, telefone e o que esta pessoa faz na equipe.");
      return;
    }
    setPending(true);
    try {
      await apiClient.patch(`/api/v1/team/${membro.user_id}/ficha`, {
        full_name: fullName.trim(),
        phone: phone.trim(),
        job_title: jobTitle.trim(),
        address: address.trim() || undefined,
      });
      toast.success("Ficha gravada.");
      await queryClient.invalidateQueries({ queryKey: ["team"] });
      onClose();
    } catch (err) {
      showApiError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={!!membro} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent semFechar>
        <DialogHeader>
          <DialogTitle>Ficha de {membro?.full_name ?? membro?.email ?? "esta pessoa"}</DialogTitle>
          <DialogDescription>
            Nome, telefone e o que ela faz nesta empresa. O e-mail de acesso não muda aqui.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="ficha-nome">Nome</Label>
            <Input id="ficha-nome" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ficha-telefone">Telefone</Label>
            <Input id="ficha-telefone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ficha-cargo">O que faz na equipe</Label>
            <Input id="ficha-cargo" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ficha-endereco">Endereço (opcional)</Label>
            <Input id="ficha-endereco" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Histórico</p>
            {historico.length === 0 ? (
              <p className="text-xs text-muted-foreground">Ainda não há mudança registrada nesta ficha.</p>
            ) : (
              <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                {historico.map((linha) => (
                  <li key={linha.id}>
                    {new Date(linha.created_at).toLocaleString("pt-BR")} · {rotuloDaAcao(linha.action)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="button" onClick={() => void salvar()} disabled={pending}>
            {pending ? "Salvando…" : "Salvar ficha"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function rotuloDaAcao(acao: string): string {
  if (acao === "member.profile_changed") return "Ficha alterada";
  if (acao === "member.access_changed") return "Permissões alteradas";
  if (acao === "member.role_changed") return "Função alterada";
  if (acao === "member.grants_changed") return "Delegação alterada";
  if (acao === "member.accepted") return "Convite aceito";
  if (acao === "member.invited") return "Convite enviado";
  if (acao === "member.invite_resent") return "Convite reenviado";
  if (acao === "member.responsavel_transferred") return "Responsável transferido";
  if (acao === "auth.password_set_by_admin") return "Senha definida";
  if (acao === "member.revoked") return "Acesso revogado";
  return acao;
}
