"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter as useNextRouter } from "next/navigation";
import { toast } from "sonner";

import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { StatusBadge } from "@/components/ds/StatusBadge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { ArrowRight, Handshake, Headset, Plus, Question, Signpost, WhatsappLogo } from "@/lib/ui/icons";
import { usePermission } from "@/hooks/auth/AuthProvider";
import { useRouters, useCreateRouter, type RouterListItem } from "@/hooks/ai/useRouters";
import type { ChannelSessionLite } from "../agents/[id]/_components/AgentForm";
import { rotuloDoEstadoDoCanal } from "@/lib/channels/estado";

interface Props {
  initialState: { routers: RouterListItem[] };
  channelSessions: ChannelSessionLite[];
}

const EXEMPLOS = [
  { frase: "Quero alugar um carro", vai: "Vendas", icon: Handshake, tone: "teal" as const },
  { frase: "Meu boleto venceu", vai: "Financeiro", icon: Headset, tone: "indigo" as const },
  { frase: "Não ficou claro", vai: "Reserva", icon: Question, tone: "amber" as const },
];

function ComoSeUsa() {
  return (
    <section className="grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <AppCard>
        <p className="text-sm font-semibold text-[var(--color-text)]">Como se usa</p>
        <ol className="mt-3 space-y-3">
          <li className="flex items-start gap-3">
            <AppIcon icon={WhatsappLogo} tone="green" size="sm" />
            <div>
              <p className="text-sm font-medium">1 · O número</p>
              <p className="text-xs leading-snug text-[var(--color-text-muted)]">
                Escolhe qual WhatsApp escuta. Só um roteador ligado por número.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <AppIcon icon={Signpost} tone="violet" size="sm" />
            <div>
              <p className="text-sm font-medium">2 · Os caminhos</p>
              <p className="text-xs leading-snug text-[var(--color-text-muted)]">
                Cada assunto aponta para um assistente. “Quero comprar” não cai em suporte.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <AppIcon icon={Headset} tone="indigo" size="sm" />
            <div>
              <p className="text-sm font-medium">3 · A reserva</p>
              <p className="text-xs leading-snug text-[var(--color-text-muted)]">
                Se nenhuma frase servir, a conversa vai para o assistente de reserva.
              </p>
            </div>
          </li>
        </ol>
      </AppCard>
      <AppCard>
        <p className="text-sm font-semibold text-[var(--color-text)]">No mesmo WhatsApp</p>
        <ul className="mt-3 space-y-2">
          {EXEMPLOS.map((ex) => (
            <li key={ex.frase} className="flex items-center gap-2 rounded-xl bg-[var(--color-bg)] px-2.5 py-2">
              <AppIcon icon={ex.icon} tone={ex.tone} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-[var(--color-text)]">“{ex.frase}”</span>
                <span className="text-xs text-[var(--color-text-muted)]">vai para {ex.vai}</span>
              </span>
            </li>
          ))}
        </ul>
      </AppCard>
    </section>
  );
}

function channelLabel(sessions: ChannelSessionLite[], id: string): string {
  const s = sessions.find((c) => c.id === id);
  if (!s) return "Número removido";
  return s.phone_number ? `${s.display_name} · ${s.phone_number}` : s.display_name;
}

export function RoutersClient({ initialState, channelSessions }: Props) {
  const { data } = useRouters(initialState);
  const routers = data?.routers ?? [];
  const canManagePerm = usePermission("ai.routers.manage");
  const [createOpen, setCreateOpen] = React.useState(false);

  return (
    <div className="flex flex-col gap-4">
      <ComoSeUsa />

      {routers.length === 0 ? (
        <AppCard className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AppIcon icon={Signpost} tone="violet" size="lg" />
            <div>
              <p className="text-sm font-semibold text-[var(--color-text)]">Ainda não há roteador</p>
              <p className="mt-0.5 max-w-lg text-sm text-[var(--color-text-muted)]">
                Sem ele, todo mundo que escreve cai no mesmo assistente. Com ele, cada assunto segue um caminho.
              </p>
            </div>
          </div>
          {canManagePerm ? (
            <Button onClick={() => setCreateOpen(true)} className="shrink-0">
              <Plus aria-hidden /> Criar meu primeiro roteador
            </Button>
          ) : null}
        </AppCard>
      ) : (
        <>
          {canManagePerm ? (
            <div className="flex justify-end">
              <Button onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden /> Novo roteador
              </Button>
            </div>
          ) : null}
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {routers.map((r) => (
              <li key={r.id}>
                <Link href={`/app/ai/routers/${r.id}`} className="block h-full">
                  <AppCard className="flex h-full flex-col gap-3" hover>
                    <div className="flex items-start gap-3">
                      <AppIcon icon={Signpost} tone={r.is_active ? "violet" : "amber"} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm font-semibold" title={r.name}>
                            {r.name}
                          </h3>
                          <StatusBadge tone={r.is_active ? "green" : "amber"}>
                            {r.is_active ? "Ligado" : "Pausado"}
                          </StatusBadge>
                        </div>
                        <p className="mt-1 truncate text-xs text-[var(--color-text-muted)]">
                          {channelLabel(channelSessions, r.channel_session_id)}
                        </p>
                      </div>
                    </div>
                    <p className="text-[13px] leading-snug text-[var(--color-text-muted)]">
                      {r.member_count === 0
                        ? "Ainda sem caminhos. Toda conversa cai no assistente de reserva."
                        : `${r.member_count} ${r.member_count === 1 ? "caminho" : "caminhos"} — cada assunto vai para um assistente.`}
                    </p>
                    <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-[var(--moope-primary)]">
                      Abrir <ArrowRight size={14} aria-hidden />
                    </span>
                  </AppCard>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <CreateRouterDialog
        key={createOpen ? "open" : "closed"}
        open={createOpen}
        onOpenChange={setCreateOpen}
        channelSessions={channelSessions}
      />
    </div>
  );
}

function CreateRouterDialog({
  open,
  onOpenChange,
  channelSessions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channelSessions: ChannelSessionLite[];
}) {
  const nextRouter = useNextRouter();
  const create = useCreateRouter();
  const [name, setName] = React.useState("");
  const [channelSessionId, setChannelSessionId] = React.useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    create.mutate(
      { name, channel_session_id: channelSessionId },
      {
        onSuccess: (res) => {
          toast.success("Roteador criado — agora escolha as intenções.");
          onOpenChange(false);
          nextRouter.push(`/app/ai/routers/${res.id}`);
        },
        onError: showApiError,
      },
    );
  }

  const valid = name.trim().length > 0 && channelSessionId.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo roteador</DialogTitle>
          <DialogDescription>
            Escolha o número de WhatsApp que ele vai atender. Depois de criado, você define as
            intenções e para qual agente cada uma vai.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="router-name">Nome</Label>
            <Input
              id="router-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Roteador de vendas"
              maxLength={120}
              autoFocus
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="router-channel">Número de WhatsApp</Label>
            <Select value={channelSessionId || undefined} onValueChange={setChannelSessionId}>
              <SelectTrigger id="router-channel">
                <SelectValue placeholder="Selecione um número" />
              </SelectTrigger>
              <SelectContent>
                {channelSessions.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {/* Mesmo JSX do editor de agente, e o mesmo defeito: o
                        estado saía cru. Consertar só um lado deixaria o outro. */}
                    {s.display_name}
                    {s.phone_number ? ` · ${s.phone_number}` : ""} ·{" "}
                    {rotuloDoEstadoDoCanal(s.status)}
                  </SelectItem>
                ))}
                {channelSessions.length === 0 ? (
                  <SelectItem value="__none__" disabled>
                    Nenhum número conectado
                  </SelectItem>
                ) : null}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Só é possível ter um roteador ativo por número.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!valid || create.isPending}>
              {create.isPending ? "Criando…" : "Criar roteador"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
