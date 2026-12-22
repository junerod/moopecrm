"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";

import { useAssentosDaEmpresa } from "@/hooks/team/useAssentosDaEmpresa";
import { useInviteMembers } from "@/hooks/team/useInviteMembers";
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
import { PRESETS, type PresetDeAcesso } from "@/lib/auth/acesso";
import { ROTULO_DO_PAPEL } from "@/lib/auth/types";
import { ROLES, type Role } from "@/lib/schemas/team";

interface ResultState {
  sent: Array<{ email: string; accept_url: string; email_dispatched: boolean; expires_at: string }>;
  failed: Array<{ email: string; reason: string }>;
}

export function InviteForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [address, setAddress] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [preset, setPreset] = useState<PresetDeAcesso>("papel");
  const [escopo, setEscopo] = useState<"todos" | "escolhidos">("todos");
  const [pipelines, setPipelines] = useState<Array<{ id: string; name: string }>>([]);
  const [funisMarcados, setFunisMarcados] = useState<Record<string, { ver: boolean; atender: boolean }>>({});
  const [result, setResult] = useState<ResultState | null>(null);
  const invite = useInviteMembers();
  const assentos = useAssentosDaEmpresa();
  const retrato = assentos.data?.data;
  const livres = retrato ? Math.max(0, retrato.limite - retrato.usados) : 0;
  const semVaga = assentos.isLoading || assentos.isError || !retrato || livres < 1;
  const escolheFunil = preset === "atendimento" || preset === "atendimento_e_campanhas";

  useEffect(() => {
    void apiClient
      .get<{ data: Array<{ id: string; name: string }> }>("/api/v1/team/funis")
      .then((res) => setPipelines(res.data))
      .catch(() => setPipelines([]));
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nome = fullName.trim();
    const correio = email.trim().toLowerCase();
    const telefone = phone.trim();
    const cargo = jobTitle.trim();
    if (nome.length < 2) {
      toast.error("Informe o nome da pessoa.");
      return;
    }
    if (!correio.includes("@")) {
      toast.error("Informe o e-mail de acesso.");
      return;
    }
    if (telefone.replace(/\D/g, "").length < 8) {
      toast.error("Informe o telefone.");
      return;
    }
    if (cargo.length < 2) {
      toast.error("Diga o que esta pessoa faz na equipe.");
      return;
    }
    if (semVaga) {
      toast.error("Não há vaga de subusuário. Quem administra a instalação libera mais na ficha da empresa.");
      return;
    }
    try {
      const res = await invite.mutateAsync({
        invitations: [
          {
            email: correio,
            role,
            preset,
            full_name: nome,
            phone: telefone,
            job_title: cargo,
            address: address.trim() || undefined,
            funil_escopo: escolheFunil ? escopo : "todos",
            funis: escolheFunil && escopo === "escolhidos"
              ? pipelines
                  .filter((pipeline) => funisMarcados[pipeline.id]?.ver)
                  .map((pipeline) => ({
                    pipeline_id: pipeline.id,
                    pode_ver: true,
                    pode_atender: Boolean(funisMarcados[pipeline.id]?.atender),
                  }))
              : [],
          },
        ],
      });
      setResult(res.data);
      const ok = res.data.sent.length;
      const ko = res.data.failed.length;
      toast.success(ok > 0 ? "Convite enviado." : `${ko} falha no convite.`);
      if (ok > 0) {
        setFullName("");
        setEmail("");
        setPhone("");
        setJobTitle("");
        setAddress("");
      }
    } catch {
      /* showApiError handled */
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-[1.2fr,1fr]">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="full_name">Nome</Label>
            <Input
              id="full_name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Maria Silva"
              autoComplete="name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">E-mail de acesso</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maria@empresa.com"
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Telefone</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(11) 99999-0000"
              autoComplete="tel"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="job_title">O que faz na equipe</Label>
            <Input
              id="job_title"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Atendente do funil Cobrança"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="address">Endereço (opcional)</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Rua, número, cidade"
              autoComplete="street-address"
            />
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
            Depois do aceite, em Equipe, dá para ajustar módulo por módulo.
          </p>
        </div>
        {escolheFunil ? (
          <div className="space-y-2">
            <Label>Funis que esta pessoa vê</Label>
            <Select value={escopo} onValueChange={(v) => setEscopo(v as "todos" | "escolhidos")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os funis</SelectItem>
                <SelectItem value="escolhidos">Só os funis marcados</SelectItem>
              </SelectContent>
            </Select>
            {escopo === "escolhidos" ? (
              <ul className="space-y-2 rounded-md border p-3">
                {pipelines.map((pipeline) => {
                  const marca = funisMarcados[pipeline.id] ?? { ver: false, atender: false };
                  return (
                    <li key={pipeline.id} className="flex flex-wrap items-center gap-3 text-sm">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={marca.ver}
                          onChange={(e) =>
                            setFunisMarcados((atual) => ({
                              ...atual,
                              [pipeline.id]: { ver: e.target.checked, atender: e.target.checked ? marca.atender : false },
                            }))
                          }
                        />
                        {pipeline.name}
                      </label>
                      <label className="flex items-center gap-2 text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={marca.atender}
                          disabled={!marca.ver}
                          onChange={(e) =>
                            setFunisMarcados((atual) => ({
                              ...atual,
                              [pipeline.id]: { ver: true, atender: e.target.checked },
                            }))
                          }
                        />
                        Atende
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {assentos.isLoading
            ? "Contando as vagas…"
            : semVaga
              ? "Sem vaga de subusuário. O convite não sai."
              : `${livres} ${livres === 1 ? "vaga livre" : "vagas livres"} de subusuário.`}
        </p>
        <Button type="submit" disabled={invite.isPending || semVaga}>
          {invite.isPending ? "Enviando…" : "Cadastrar e enviar convite"}
        </Button>
      </form>

      <div className="space-y-4">
        {result ? (
          <>
            {result.sent.length > 0 ? (
              <section>
                <h2 className="text-sm font-semibold">Convite enviado</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {result.sent.map((s) => (
                    <li key={s.email} className="rounded-md border p-2">
                      <div className="font-medium">{s.email}</div>
                      <div className="text-xs text-muted-foreground">
                        {s.email_dispatched
                          ? "A pessoa recebe o link, cria a senha e entra com este e-mail."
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
                <h2 className="text-sm font-semibold text-destructive">Não saiu</h2>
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
          <div className="rounded-md border p-4 text-sm text-muted-foreground">
            Cadastre uma pessoa por vez. O e-mail é a chave de entrada. Nome, telefone e o que ela faz na equipe ficam na ficha, para você achar, ligar e saber o papel dela quando for mudar permissão ou tirar o acesso.
          </div>
        )}
      </div>
    </div>
  );
}
