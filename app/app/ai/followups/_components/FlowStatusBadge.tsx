import { StatusBadge } from "@/components/ds/StatusBadge";
import type { TomDs } from "@/lib/design-system/tones";
import type { FollowupFlowStatus } from "@/hooks/followup/useFollowupFlows";

const LABEL: Record<FollowupFlowStatus, string> = {
  draft: "Rascunho",
  active: "Ativo",
  disabled: "Desativado",
};

const TOM: Record<FollowupFlowStatus, TomDs> = {
  draft: "indigo",
  active: "green",
  disabled: "amber",
};

export function FlowStatusBadge({ status }: { status: FollowupFlowStatus }) {
  return (
    <StatusBadge tone={TOM[status]} aria-label={`status: ${LABEL[status]}`}>
      {LABEL[status]}
    </StatusBadge>
  );
}
