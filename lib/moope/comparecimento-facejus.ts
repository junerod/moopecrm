import type { ActivityType } from "@/lib/leads/activity-vocabulary";

export type DesfechoDaConsulta = "compareceu" | "nao_compareceu" | "desfeito";

export interface FraseDoComparecimento {
  type: ActivityType;
  reason: string;
}

function quando(startsAt: unknown): string {
  const texto = typeof startsAt === "string" ? startsAt.trim() : "";
  const m = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return "";
  return m[4] ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

/** A linha que a timeline do CRM mostra quando o Facejus registra a consulta. */
export function fraseDoComparecimento(payload: {
  outcome?: unknown;
  starts_at?: unknown;
}): FraseDoComparecimento | null {
  const outcome = payload.outcome;
  if (outcome !== "compareceu" && outcome !== "nao_compareceu" && outcome !== "desfeito") {
    return null;
  }
  const prefixo = quando(payload.starts_at) ? `Consulta de ${quando(payload.starts_at)}` : "Consulta";
  if (outcome === "compareceu") {
    return { type: "appointment_completed", reason: `${prefixo}: o cliente compareceu.` };
  }
  if (outcome === "nao_compareceu") {
    return { type: "appointment_no_show", reason: `${prefixo}: o cliente não compareceu.` };
  }
  return { type: "note", reason: `${prefixo}: o comparecimento foi desfeito.` };
}
