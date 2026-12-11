import type { StatusVisualDaCampanha } from "@/lib/campanhas/tipos";

/** Três faixas da lista. Agendada conta como no ar: já tem hora. */
export type FaixaDaCampanha = "no_ar" | "preparando" | "encerradas";

export function faixaDaCampanha(status: StatusVisualDaCampanha): FaixaDaCampanha {
  if (status === "running" || status === "scheduled") return "no_ar";
  if (status === "draft" || status === "preparing") return "preparando";
  return "encerradas";
}
