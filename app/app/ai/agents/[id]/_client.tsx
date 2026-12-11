"use client";
import { AgentEditor } from "@/components/ai/AgentEditor";
import type { BusinessHoursValue } from "@/app/app/ai/agents/[id]/_components/GradeDeHorario";
import type { AgentRow } from "@/hooks/ai/useAgent";
import type { CapacidadeAmigavel } from "@/lib/business-packs/capacidades";

interface Props {
  agentId: string;
  initialData: AgentRow;
  readOnly?: boolean;
  papel?: string | null;
  capacidades?: CapacidadeAmigavel[];
  aiMode?: string;
  gradeInicial?: BusinessHoursValue | null;
  temVersaoPublicada?: boolean;
}

export function AgentEditorClient({
  agentId,
  initialData,
  readOnly,
  papel,
  capacidades,
  aiMode,
  gradeInicial = null,
  temVersaoPublicada = false,
}: Props) {
  return (
    <AgentEditor
      agentId={agentId}
      initialData={initialData}
      readOnly={readOnly}
      papel={papel}
      capacidades={capacidades}
      aiMode={aiMode}
      gradeInicial={gradeInicial}
      temVersaoPublicada={temVersaoPublicada}
    />
  );
}
