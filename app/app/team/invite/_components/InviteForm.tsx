"use client";
import { useState } from "react";
import { toast } from "sonner";

import { useAssentosDaEmpresa } from "@/hooks/team/useAssentosDaEmpresa";
import { useInviteMembers } from "@/hooks/team/useInviteMembers";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PRESETS, type PresetDeAcesso } from "@/lib/auth/acesso";
import { ROTULO_DO_PAPEL } from "@/lib/auth/types";
import { ROLES, type Role } from "@/lib/schemas/team";

interface ResultState {
  sent: Array<{ email: string; accept_url: string; email_dispatched: boolean; expires_at: string }>;
  failed: Array<{ email: string; reason: string }>;
}

export function InviteForm() {
  const [emailsRaw, setEmailsRaw] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [preset, setPreset] = useState<PresetDeAcesso>("papel");
  const [result, setResult] = useState<ResultState | null>(null);
  const invite = useInviteMembers();
  const assentos = useAssentosDaEmpresa();
  const retrato = assentos.data?.data;
  const livres = retrato ? Math.max(0, retrato.limite - retrato.usados) : 0;
  const semVaga = assentos.isLoading || assentos.isError || !retrato || livres < 1;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emails = emailsRaw
      .split(/[\n,;]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const unique = Array.from(new Set(emails));
    if (unique.length === 0) {
      toast.error("Adicione ao menos um email.");
      return;
    }
    if (unique.length > 20) {
      toast.error("Máximo 20 emails por convite.");
      return;
    }
    if (semVaga || unique.length > livres) {
      toast.error(
        livres < 1
          ? "Não há vaga de subusuário. Quem administra a instalação libera mais na ficha da empresa."
          : `Cabem ${livres} ${livres === 1 ? "subusuário" : "subusuários"} neste envio.`,
      );
      return;
    }
    try {
      const res = await invite.mutateAsync({
        invitations: unique.map((email) => ({ email, role, preset })),
      });
      setResult(res.data);
      const ok = res.data.sent.length;
      const ko = res.data.failed.length;
      toast.success(`${ok} convite(s) enviado(s)${ko > 0 ? `, ${ko} falha(s).` : "."}`);
      setEmailsRaw("");
    } catch {
      /* showApiError handled */
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-[1fr,2fr]">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="emails">Emails</Label>
          <Textarea
            id="emails"
            value={emailsRaw}
            onChange={(e) => setEmailsRaw(e.target.value)}
            rows={8}
            placeholder={"alice@empresa.com\nbob@empresa.com"}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">O que essas pessoas podem fazer</Label>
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
        <div className="space-y-2">
          <Label htmlFor="preset">O que esta pessoa vai ver</Label>
          <Select value={preset} onValueChange={(v) => setPreset(v as PresetDeAcesso)}>
            <SelectTrigger id="preset">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="papel">Como a função</SelectItem>
              <SelectItem value="atendimento">{PRESETS.atendimento.titulo}</SelectItem>
              <SelectItem value="campanhas">{PRESETS.campanhas.titulo}</SelectItem>
              <SelectItem value="atendimento_e_campanhas">{PRESETS.atendimento_e_campanhas.titulo}</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Depois do aceite, em Equipe, dá para escolher módulo por módulo e quais funis a pessoa vê e atende.
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          {assentos.isLoading
            ? "Contando as vagas…"
            : semVaga
              ? "Sem vaga de subusuário. O convite não sai."
              : `${livres} ${livres === 1 ? "vaga livre" : "vagas livres"} de subusuário.`}
        </p>
        <Button type="submit" disabled={invite.isPending || semVaga}>
          {invite.isPending ? "Enviando…" : "Enviar convites"}
        </Button>
      </form>

      <div className="space-y-4">
        {result ? (
          <>
            {result.sent.length > 0 ? (
              <section>
                <h2 className="text-sm font-semibold">Enviados ({result.sent.length})</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {result.sent.map((s) => (
                    <li key={s.email} className="rounded-md border p-2">
                      <div className="font-medium">{s.email}</div>
                      <div className="text-xs text-muted-foreground">
                        {s.email_dispatched
                          ? "Email enviado."
                          : "Resend não configurado — link copiável abaixo (DEV)."}
                      </div>
                      {!s.email_dispatched ? (
                        <code className="mt-1 block break-all text-xs">{s.accept_url}</code>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {result.failed.length > 0 ? (
              <section>
                <h2 className="text-sm font-semibold text-destructive">
                  Falhas ({result.failed.length})
                </h2>
                <ul className="mt-2 space-y-1 text-sm">
                  {result.failed.map((f) => (
                    <li key={f.email}>
                      <span className="font-medium">{f.email}</span>{" "}
                      <span className="text-muted-foreground">
                        —{" "}
                        {f.reason === "seat_limit_reached"
                          ? "sem assento livre. Peça a quem administra a instalação para liberar mais."
                          : f.reason === "already_member"
                            ? "já está na empresa."
                            : f.reason}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Resultados aparecerão aqui após o envio.
          </p>
        )}
      </div>
    </div>
  );
}
