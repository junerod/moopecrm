"use client";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { PortaDoManual } from "@/components/manual/PortaDoManual";
import { Sidebar } from "@/components/shell/Sidebar";
import { TopBar } from "@/components/shell/TopBar";
import { useAttendantHeartbeat } from "@/hooks/inbox/useAttendantHeartbeat";
import { useTransferNotice } from "@/hooks/inbox/useTransferNotice";

interface AppShellProps {
  sidebarCollapsed: boolean;
  children: ReactNode;
  faixas?: ReactNode;
}

export function AppShell({ sidebarCollapsed, children, faixas }: AppShellProps) {
  useAttendantHeartbeat();
  useTransferNotice();
  return (
    // A casca cabe na tela. Sem isto a página cresce com o conteúdo, o
    // documento inteiro rola e o menu lateral sobe junto — o sticky não
    // segura, porque `overflow-x: hidden` em html/body faz os dois virarem
    // área de rolagem e o sticky gruda no body, que não é quem rola.
    <div className="flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-background">
      {faixas}
      <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <div className="hidden h-full md:block">
          <Suspense fallback={<div className={sidebarCollapsed ? "h-full w-16" : "h-full w-56"} />}>
            <Sidebar collapsed={sidebarCollapsed} />
          </Suspense>
        </div>
      {/*
        `min-w-0` é o que permite a coluna de conteúdo ENCOLHER. Um flex item
        nasce com `min-width: auto`, ou seja, nunca fica menor que o conteúdo —
        então qualquer bloco largo (uma fila de abas, uma tabela) empurrava a
        PÁGINA INTEIRA para o lado em vez de rolar dentro da própria caixa, e o
        conteúdo sumia sem nada indicando que existia.

        Medido em 390x844 no detalhe do agente, que tem seis abas: a página
        estourava 476px na horizontal; com esta classe, 212px — o que sobra é o
        cabeçalho, presente também em telas que não têm abas (a lista de agentes
        estoura 236px). Isolado ancestral por ancestral: é este o que decide.
      */}
      {/*
        Sem `md:ml-*`: a barra voltou a ocupar lugar na linha (ver o comentário
        em `Sidebar.tsx`), então o que sobra para esta coluna é exatamente o que
        ela não usou. A margem existia para compensar uma barra `fixed`, e era a
        SEGUNDA medida da mesma coisa — a que discordava e deixava a barra por
        cima da lista.
      */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        {/*
          No celular o respiro é `--shell-pad` (12px). No desktop continua 24px.
          A inbox cancela esse respiro e ocupa a tela; as outras páginas herdam
          o padding. A conta da altura da inbox usa o mesmo token — se os dois
          divergirem, o composer nasce fora da tela de novo.
        */}
        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-[var(--shell-pad)]">
          {children}
        </main>
        <Suspense fallback={null}>
          <PortaDoManual collapsed={sidebarCollapsed} />
        </Suspense>
        </div>
      </div>
    </div>
  );
}
