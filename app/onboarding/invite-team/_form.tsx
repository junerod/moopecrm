"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { copyToClipboard } from "@/lib/clipboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { sendOnboardingInvites } from "@/app/actions/onboarding/sendOnboardingInvites";
import { ROLES, type Role } from "@/lib/schemas/team";
import { ROTULO_DO_PAPEL } from "@/lib/auth/types";
import { AcoesDoPasso } from "@/app/onboarding/_components/VoltarDoPasso";

export function InviteTeamForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [undelivered, setUndelivered] = useState<{ email: string; accept_url: string }[]>([]);
  const [pending, startTransition] = useTransition();

  const submit = (skip: boolean) => {
    startTransition(async () => {
      if (skip) {
        const res = await sendOnboardingInvites({ invitations: [], skip: true });
        if (res && !res.ok) toast.error(`Falha: ${res.error}`);
        return;
      }
      const nome = fullName.trim();
      const correio = email.trim().toLowerCase();
      const telefone = phone.trim();
      const cargo = jobTitle.trim();
      if (nome.length < 2 || !correio.includes("@") || telefone.replace(/\D/g, "").length < 8 || cargo.length < 2) {
        toast.error("Informe nome, e-mail, telefone e o que esta pessoa faz na equipe, ou pule.");
        return;
      }
      const res = await sendOnboardingInvites({
        invitations: [{ email: correio, role, full_name: nome, phone: telefone, job_title: cargo }],
      });
      if (res && !res.ok) {
        toast.error(`Falha: ${res.error}`);
        return;
      }
      if (res && res.ok && res.undelivered?.length) {
        setUndelivered(res.undelivered);
        toast.warning(
          "O e-mail não saiu. Copie o link abaixo e envie você mesmo.",
        );
      }
    });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/70 p-6 shadow-xl shadow-black/30">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="full_name">Nome</Label>
          <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Maria Silva" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail de acesso</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="maria@empresa.com" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Telefone</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-0000" />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="job_title">O que faz na equipe</Label>
          <Input id="job_title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Atendente" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="role">Função</Label>
        <Select value={role} onValueChange={(v) => setRole(v as Role)}>
          <SelectTrigger id="role">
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
      </div>

      {undelivered.length > 0 && (
        <div className="space-y-3 rounded-md border border-amber-300/60 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-950/20">
          <p className="text-sm font-medium">
            Esta instalação não envia e-mail. O convite está pronto — copie o link
            e mande por onde você já fala com essa pessoa:
          </p>
          <ul className="space-y-2">
            {undelivered.map((u) => (
              <li key={u.email} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-xs">
                  <span className="font-medium">{u.email}</span>{" "}
                  <code className="break-all text-muted-foreground">{u.accept_url}</code>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void copyToClipboard(u.accept_url).then((ok) => {
                      if (ok) toast.success("Link copiado.");
                      else toast.error("Não consegui copiar — selecione e copie o link manualmente.");
                    });
                  }}
                >
                  Copiar link
                </Button>
              </li>
            ))}
          </ul>
          <AcoesDoPasso
            segmento="invite-team"
            avancar={
              <Button type="button" onClick={() => (window.location.href = "/onboarding")}>
                Continuar
              </Button>
            }
          />
        </div>
      )}

      <AcoesDoPasso
        segmento="invite-team"
        pular={
          <Button type="button" variant="ghost" disabled={pending} onClick={() => submit(true)}>
            Pular por enquanto
          </Button>
        }
        avancar={
          <Button type="button" disabled={pending} onClick={() => submit(false)}>
            {pending ? "Enviando..." : "Cadastrar e enviar convite"}
          </Button>
        }
      />
    </div>
  );
}
