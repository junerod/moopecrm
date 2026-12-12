import { Badge } from "@/components/ui/badge";
import type { FollowupFlowStatus } from "@/hooks/followup/useFollowupFlows";

const LABEL: Record<FollowupFlowStatus, string> = {
  draft: "Rascunho",
  active: "Ativo",
  disabled: "Desativado",
};

const VARIANT: Record<FollowupFlowStatus, "neutral" | "success" | "warning"> = {
  draft: "neutral",
  active: "success",
  disabled: "warning",
};

const COR: Record<FollowupFlowStatus, string> = {
  draft: "!bg-[#0b1f3a] !text-white",
  active: "!bg-[#0f766e] !text-white",
  disabled: "!bg-[#b45309] !text-white",
};

export function FlowStatusBadge({ status }: { status: FollowupFlowStatus }) {
  return (
    <Badge variant={VARIANT[status]} aria-label={`status: ${LABEL[status]}`} className={COR[status]}>
      {LABEL[status]}
    </Badge>
  );
}
