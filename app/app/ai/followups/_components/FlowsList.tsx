"use client";
import { useState } from "react";
import Link from "next/link";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AppCard } from "@/components/ds/AppCard";
import { AppIcon } from "@/components/ds/AppIcon";
import { Button } from "@/components/ui/button";
import { Clock, FlowArrow, Plus, Robot, Trash } from "@/lib/ui/icons";
import {
  useDeleteFollowupFlow,
  useFollowupFlows,
  type FollowupFlowPointerRow,
} from "@/hooks/followup/useFollowupFlows";
import { FlowStatusBadge } from "./FlowStatusBadge";
import { NewFlowDialog } from "./NewFlowDialog";

interface Props {
  initialData: FollowupFlowPointerRow[];
  canWrite: boolean;
  purpose?: "followup" | "bot";
  /** Aba Avançado: a mesma lista, lida como quadro de etapas. */
  modo?: "quadro";
}

function falaDoHandoff(policy: string): string {
  if (policy === "cancel") return "Para se uma pessoa assumir";
  if (policy === "allow") return "Continua mesmo com uma pessoa";
  return "Pausa se uma pessoa assumir";
}

function falaDoFluxo(publicado: boolean, ehBot: boolean, quadro: boolean): string {
  if (ehBot) {
    return publicado
      ? "Menu publicado. Responde a primeira mensagem."
      : "Menu em rascunho. Ainda não responde.";
  }
  if (quadro) {
    return publicado
      ? "Quadro publicado. As etapas estão no ar."
      : "Quadro em rascunho. As etapas ainda não valem.";
  }
  return publicado
    ? "Recado publicado. Sai sozinho na hora marcada."
    : "Recado em rascunho. Ainda não sai.";
}

function formatUpdatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function FlowsList({ initialData, canWrite, purpose = "followup", modo }: Props) {
  const { data } = useFollowupFlows({ initialData });
  const apagar = useDeleteFollowupFlow();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [alvo, setAlvo] = useState<FollowupFlowPointerRow | null>(null);

  const flows = (data ?? []).filter((f) =>
    purpose === "bot" ? f.purpose === "bot" : f.purpose !== "bot",
  );
  const ehBot = purpose === "bot";
  const quadro = modo === "quadro";
  const introducao = ehBot
    ? "Menus que você já tem. Abrir leva ao quadro."
    : quadro
      ? "Quadros de etapas. Abrir desenha o que acontece."
      : "Recados que saem sozinhos. Abrir muda a mensagem e a hora.";

  const newFlowButton = (
    <Button onClick={() => setDialogOpen(true)} className="w-full sm:w-auto">
      <Plus size={14} aria-hidden className="mr-2" /> {ehBot ? "Novo bot" : "Novo fluxo"}
    </Button>
  );

  if (flows.length === 0) {
    return (
      <>
        <AppCard className="flex flex-col items-center gap-3 py-10 text-center">
          <AppIcon icon={ehBot ? Robot : FlowArrow} tone={ehBot ? "cyan" : "indigo"} size="lg" />
          <h2 className="font-medium">{ehBot ? "Nenhum bot ainda" : quadro ? "Nenhum quadro ainda" : "Nenhum recado ainda"}</h2>
          <p className="max-w-sm text-sm text-[var(--color-text-muted)]">
            {ehBot
              ? "Use um modelo acima, ou crie um bot vazio e desenhe no quadro."
              : "O sistema volta a falar sozinho quando o cliente sumir ou mudar de etapa."}
          </p>
          {canWrite && <div className="mt-1">{newFlowButton}</div>}
        </AppCard>
        {canWrite && <NewFlowDialog open={dialogOpen} onOpenChange={setDialogOpen} purpose={purpose} />}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-[var(--color-text-muted)]">{introducao}</p>
        {canWrite ? newFlowButton : null}
      </div>

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {flows.map((flow) => (
          <li key={flow.id}>
            <AppCard className="flex h-full flex-col" hover>
              <Link href={`/app/ai/followups/${flow.id}`} className="flex flex-1 flex-col gap-3">
                <div className="flex items-start gap-3">
                  <AppIcon icon={ehBot ? Robot : quadro ? FlowArrow : Clock} tone={ehBot ? "cyan" : quadro ? "indigo" : "amber"} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-w-0 flex-1 truncate text-sm font-semibold" title={flow.name}>
                        {flow.name}
                      </h3>
                      <FlowStatusBadge status={flow.status} />
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-[var(--color-text-muted)]">
                      {falaDoFluxo(Boolean(flow.active_version_id), ehBot, quadro)}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {falaDoHandoff(flow.handoff_policy)} · {formatUpdatedAt(flow.updated_at)}
                </p>
                <span className="text-xs font-medium text-[var(--moope-primary)]">Abrir quadro</span>
              </Link>
              {canWrite && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="self-start text-destructive hover:text-destructive"
                  data-testid={`apagar-fluxo-${flow.id}`}
                  onClick={() => setAlvo(flow)}
                >
                  <Trash size={14} aria-hidden className="mr-1.5" />
                  Apagar
                </Button>
              )}
            </AppCard>
          </li>
        ))}
      </ul>

      <AlertDialog open={alvo !== null} onOpenChange={(aberto) => !aberto && setAlvo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {ehBot ? "Apagar este bot?" : "Apagar esta automação?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {alvo
                ? `«${alvo.name}» some da lista e para de falar com o cliente. Isso não volta.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirmar-apagar-fluxo"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!alvo) return;
                apagar.mutate(alvo.id);
                setAlvo(null);
              }}
            >
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {canWrite && <NewFlowDialog open={dialogOpen} onOpenChange={setDialogOpen} purpose={purpose} />}
    </div>
  );
}
