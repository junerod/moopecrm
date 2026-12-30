"use client";
/**
 * Tabs do detalhe de agent. Wave 12 (S-13.12) entrega Test, Runs e History.
 */
import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AgentForm, type ChannelSessionLite } from "./AgentForm";
import type { CoberturaPorFunil } from "./FunisDoAgente";
import type { FunilDaResposta } from "@/hooks/pipelines/usePipelines";
import { TestPanel } from "./TestPanel";
import { RunsTable } from "./RunsTable";
import { UsoDasCapacidades } from "./UsoDasCapacidades";
import { VersionHistory } from "./VersionHistory";
import { ProposalsPanel } from "./ProposalsPanel";
import { PainelDeVoz } from "./PainelDeVoz";
import type { AgentRow } from "@/hooks/ai/useAgent";
import type { AgentVersionRow } from "@/hooks/ai/useAgentVersions";
import type { CredentialRow } from "@/hooks/ai/useCredentials";

interface Props {
  /** Funis da org, para a marcação de escopo do agente (spec 17 passo 3). */
  funis?: FunilDaResposta[];
  cobertura?: CoberturaPorFunil;
  agent: AgentRow;
  draft: AgentVersionRow | null;
  published: AgentVersionRow | null;
  /** De onde o formulário se hidrata — ver `lib/ai/agents/versoes-da-tela.ts`. */
  base?: AgentVersionRow | null;
  /** Rascunho anterior à publicada: existe, mas não abre nem publica. */
  draftObsoleto?: AgentVersionRow | null;
  versions: AgentVersionRow[];
  credentials: CredentialRow[];
  /** Provedores cuja chave veio na instalação — ver `AgentForm`. */
  provedoresDaInstalacao?: string[];
  channelSessions: ChannelSessionLite[];
  routerMembership?: { routerId: string; routerName: string } | null;
  audiosUsadosNoMes?: number;
  temChaveOpenAi?: boolean;
  readOnly?: boolean;
}

export function AgentTabs(props: Props) {
  const [tab, setTab] = React.useState<
    "configuration" | "voice" | "test" | "capacidades" | "runs" | "history" | "proposals"
  >("configuration");
  const ajuda: Record<typeof tab, string> = {
    configuration:
      "O passo a passo de quem ele é, qual inteligência usa e o que pode fazer. Salvar grava o rascunho; Publicar coloca no ar.",
    voice:
      "Escolha a voz, o estilo e quando o assistente responde em áudio no WhatsApp. Valores, links e cotações seguem protegidos.",
    test: "Uma conversa de ensaio. Nada sai no WhatsApp. Salve um rascunho antes — o teste usa essa versão, não a que está no ar.",
    capacidades:
      "O que ele realmente usou nos atendimentos: o que funciona, o que falha e o que está ligado sem nunca ter sido chamado.",
    runs: "Cada vez que ele atendeu de verdade ou em teste, com o que aconteceu.",
    history: "As versões já salvas. Publicar não apaga a anterior.",
    proposals:
      "Melhorias que o sistema sugere a partir das conversas. Nada entra sozinho: você lê e decide se aplica.",
  };

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v as typeof tab)}
      className="flex flex-col gap-4"
    >
      <TabsList className="h-auto flex-wrap justify-start">
        <TabsTrigger value="configuration">Configuração</TabsTrigger>
        <TabsTrigger value="voice">Voz e Áudio</TabsTrigger>
        <TabsTrigger value="test">Teste</TabsTrigger>
        <TabsTrigger value="capacidades">Capacidades</TabsTrigger>
        <TabsTrigger value="runs">Execuções</TabsTrigger>
        <TabsTrigger value="history">Histórico</TabsTrigger>
        <TabsTrigger value="proposals">Propostas</TabsTrigger>
      </TabsList>
      <p className="text-sm text-muted-foreground" data-testid="ajuda-da-aba">
        {ajuda[tab]}
      </p>

      <TabsContent value="configuration" className="m-0">
        <AgentForm
          mode="edit"
          agent={props.agent}
          draft={props.draft}
          published={props.published}
          base={props.base}
          draftObsoleto={props.draftObsoleto}
          credentials={props.credentials}
          provedoresDaInstalacao={props.provedoresDaInstalacao}
          channelSessions={props.channelSessions}
          funis={props.funis}
          cobertura={props.cobertura}
          routerMembership={props.routerMembership}
          readOnly={props.readOnly}
        />
      </TabsContent>

      <TabsContent value="voice" className="m-0">
        <PainelDeVoz
          agentId={props.agent.id}
          agentConfig={props.agent.config}
          audiosUsadosNoMes={props.audiosUsadosNoMes ?? 0}
          temChaveOpenAi={props.temChaveOpenAi ?? false}
          readOnly={props.readOnly}
        />
      </TabsContent>

      <TabsContent value="test" className="m-0">
        <TestPanel
          agent={props.agent}
          draft={props.draft}
          published={props.published}
          readOnly={props.readOnly}
        />
      </TabsContent>

      <TabsContent value="capacidades" className="m-0">
        <UsoDasCapacidades agentId={props.agent.id} active={tab === "capacidades"} />
      </TabsContent>

      <TabsContent value="runs" className="m-0">
        <RunsTable agentId={props.agent.id} active={tab === "runs"} />
      </TabsContent>

      <TabsContent value="proposals" className="m-0">
        <ProposalsPanel
          agentId={props.agent.id}
          active={tab === "proposals"}
          readOnly={props.readOnly}
        />
      </TabsContent>

      <TabsContent value="history" className="m-0">
        <VersionHistory
          agentId={props.agent.id}
          versions={props.versions}
          readOnly={props.readOnly}
        />
      </TabsContent>
    </Tabs>
  );
}
