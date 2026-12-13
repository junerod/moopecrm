"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { AppIcon } from "@/components/ds/AppIcon";
import { useCreateFollowupFlow } from "@/hooks/followup/useFollowupFlows";
import type { TomDs } from "@/lib/design-system/tones";
import type { IdDeModeloPronto } from "@/lib/followup/modelo-de-menu";
import { Bell, Car, PencilSimple, Scales, Storefront } from "@/lib/ui/icons";

type Atalho = {
  id: IdDeModeloPronto | "meu";
  nome: string;
  explica: string;
  nomeDoBot: string;
  icon: typeof Storefront;
  tone: TomDs;
};

const ATALHOS: Atalho[] = [
  {
    id: "escritorio",
    nome: "Jurídico",
    explica: "Advogado e agendar chamam alguém. A dúvida segue para o assistente.",
    nomeDoBot: "Recepção",
    icon: Scales,
    tone: "amber",
  },
  {
    id: "locadora",
    nome: "Locadora",
    explica: "Contrato, placa e boleto saem do Moope. Socorro chama uma pessoa.",
    nomeDoBot: "Recepção da locadora",
    icon: Car,
    tone: "teal",
  },
  {
    id: "loja",
    nome: "Primeiro atendimento da loja",
    explica: "Vendas chama alguém. A dúvida segue para o assistente. Horário já vem escrito.",
    nomeDoBot: "Recepção da loja",
    icon: Storefront,
    tone: "blue",
  },
  {
    id: "aviso",
    nome: "Só avisar a equipe",
    explica: "Sem menu. A pessoa escreve e a equipe lê um comentário na Central.",
    nomeDoBot: "Avisar a equipe",
    icon: Bell,
    tone: "green",
  },
  {
    id: "meu",
    nome: "Montar o meu",
    explica: "Pergunta o nome, quantas opções e o que cada uma faz.",
    nomeDoBot: "Meu bot",
    icon: PencilSimple,
    tone: "violet",
  },
];

export function AtalhosDeBot({ canWrite }: { canWrite: boolean }) {
  const router = useRouter();
  const criar = useCreateFollowupFlow();
  const [qual, setQual] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function usar(atalho: Atalho) {
    setErro(null);
    setQual(atalho.id);
    criar.mutate(
      { name: atalho.nomeDoBot, purpose: "bot" },
      {
        onSuccess: (criado) => {
          router.push(`/app/ai/followups/${criado.id}?modelo=${atalho.id}`);
        },
        onError: () => {
          setQual(null);
          setErro("Não consegui criar. Se já existe um bot com esse nome, apague o antigo ou use Novo bot.");
        },
      },
    );
  }

  return (
    <section className="space-y-3" data-testid="atalhos-de-bot">
      <div>
        <h2 className="text-sm font-semibold text-[var(--color-text)]">Como começar</h2>
        <p className="mt-0.5 max-w-3xl text-sm text-[var(--color-text-muted)]">
          Escolha um modelo. O quadro abre pronto. Publique só um menu de primeira mensagem.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {ATALHOS.map((atalho) => (
          <button
            key={atalho.id}
            type="button"
            disabled={!canWrite || criar.isPending}
            onClick={() => usar(atalho)}
            data-testid={`atalho-${atalho.id}`}
            className="flex h-full items-start gap-3 rounded-[12px] bg-[var(--color-surface)] px-3.5 py-3 text-left shadow-[var(--shadow-sm)] ring-1 ring-[var(--color-border)] transition-shadow hover:shadow-[var(--shadow-md)] disabled:opacity-60"
          >
            <AppIcon icon={atalho.icon} tone={atalho.tone} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--color-text)]">{atalho.nome}</span>
              <span className="mt-0.5 block text-xs leading-snug text-[var(--color-text-muted)]">{atalho.explica}</span>
              {qual === atalho.id ? (
                <span className="mt-1 block text-xs font-medium text-[var(--moope-primary)]">Abrindo o quadro…</span>
              ) : null}
            </span>
          </button>
        ))}
      </div>
      {!canWrite ? (
        <p className="text-xs text-[var(--color-text-muted)]">Quem cria o bot é um gerente ou administrador.</p>
      ) : null}
      {erro ? <p className="text-sm text-red-600 dark:text-red-400">{erro}</p> : null}
    </section>
  );
}
