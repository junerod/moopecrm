/**
 * Porta única das telas de atendimento.
 * Gerente entra. Atendente vai para 403. A caixa só abre para administrador.
 */
import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { DEFAULT_VISIBILITY_MODE, ROLE_RANK, type VisibilityMode } from "@/lib/auth/types";
import { lerAiMode } from "@/lib/ai/execucao/modos";
import { cicloSdrLigado } from "@/lib/comercial/ciclo-sdr";
import { lerDiaDaFila } from "@/lib/inbox/corte-da-fila";
import { rotuloDoModoIa } from "@/lib/negocio/rotulos";
import { routingConfigSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { RoutingMode } from "@/lib/schemas/routing";

export interface EstadoDoAtendimento {
  mode: RoutingMode;
  max_retries: number;
  backoff_seconds: number;
  visibility_mode: VisibilityMode;
  fila_desde: string | null;
  ai_mode: ReturnType<typeof lerAiMode>;
  ciclo_sdr_ligado: boolean;
  isAdmin: boolean;
}

const ROTULO_MODO: Record<RoutingMode, string> = {
  manual: "Manual",
  round_robin: "Automática",
};

const ROTULO_VISIBILIDADE: Record<VisibilityMode, string> = {
  all: "Todos veem tudo",
  own_and_unassigned: "Os seus, mais os sem dono",
  own: "Só os seus",
};

export function rotuloDoModoDeFila(mode: RoutingMode): string {
  return ROTULO_MODO[mode];
}

export function rotuloDaVisibilidade(modo: VisibilityMode): string {
  return ROTULO_VISIBILIDADE[modo];
}

export async function carregarAtendimento(opts?: {
  admin?: boolean;
}): Promise<EstadoDoAtendimento> {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!user.is_platform_admin && ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }
  const isAdmin = Boolean(user.is_platform_admin || ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin);
  if (opts?.admin && !isAdmin) redirect("/403");

  const supabase = await createClient();
  const { data } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", activeOrg.orgId)
    .maybeSingle();

  const settings = ((data?.settings as Record<string, unknown> | null) ?? {}) as {
    routing?: unknown;
    visibility_mode?: VisibilityMode;
    ai_mode?: unknown;
  };
  const routing = routingConfigSchema.catch(routingConfigSchema.parse({})).parse(settings.routing ?? {});

  return {
    ...routing,
    visibility_mode: settings.visibility_mode ?? DEFAULT_VISIBILITY_MODE,
    fila_desde: lerDiaDaFila(settings),
    ai_mode: lerAiMode(settings.ai_mode),
    ciclo_sdr_ligado: cicloSdrLigado(settings),
    isAdmin,
  };
}

export function resumoDoHub(estado: EstadoDoAtendimento): {
  fila: string;
  ia: string;
  sdr: string;
} {
  const corte = estado.fila_desde ? ` · fila desde ${estado.fila_desde}` : "";
  return {
    fila: `${rotuloDoModoDeFila(estado.mode)} · ${rotuloDaVisibilidade(estado.visibility_mode)}${corte}`,
    ia: rotuloDoModoIa(estado.ai_mode),
    sdr: estado.ciclo_sdr_ligado ? "Ligado" : "Desligado",
  };
}
