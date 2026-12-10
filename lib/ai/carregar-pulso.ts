/**
 * Fatos do pulso, lidos com o cliente admin e filtrados pela organização
 * que a sessão já resolveu. `job_queue` não é tabela do browser.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lerPulsoDoAtendimento, type FatosDoPulso, type PulsoDoAtendimento } from "./pulso-do-atendimento";

export interface PulsoCarregado extends PulsoDoAtendimento {
  ultimaAoVivo: string | null;
  ultimoTurno: string | null;
  semTurno: number;
  historicoSemTurno: number;
  /** Sessão WORKING usada como âncora do aviso. Null se nenhuma está no ar. */
  sessaoNoArId: string | null;
  /** ISO da inbound mais antiga ainda sem turno. Âncora do episódio. */
  esperaDesde: string | null;
}

export async function carregarPulso(
  admin: SupabaseClient,
  organizationId: string,
  agoraMs: number = Date.now(),
): Promise<PulsoCarregado> {
  const { data: sessoes } = await admin
    .from("channel_sessions")
    .select("id, status")
    .eq("organization_id", organizationId)
    .is("archived_at", null);

  const linhas = sessoes ?? [];
  const noAr = linhas.find((s) => (s.status ?? "").toUpperCase() === "WORKING");

  const { data: turno } = await admin
    .from("job_queue")
    .select("created_at")
    .eq("organization_id", organizationId)
    .eq("kind", "inbound_turn")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const ultimoTurno = (turno?.created_at as string | null) ?? null;
  const corte = ultimoTurno ?? "1970-01-01T00:00:00.000Z";

  const { count: semTurno } = await admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("direction", "inbound")
    .gt("created_at", corte);

  const { count: historicoSemTurno } = await admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("direction", "inbound")
    .gt("created_at", corte)
    .eq("metadata->>historico", "true");

  const { data: aoVivo } = await admin
    .from("messages")
    .select("created_at")
    .eq("organization_id", organizationId)
    .eq("direction", "inbound")
    .or("metadata->>historico.is.null,metadata->>historico.neq.true")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: antiga } = await admin
    .from("messages")
    .select("created_at")
    .eq("organization_id", organizationId)
    .eq("direction", "inbound")
    .gt("created_at", corte)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const esperaDesde = (antiga?.created_at as string | null) ?? null;
  const esperaMs = esperaDesde ? Math.max(0, agoraMs - Date.parse(esperaDesde)) : 0;

  const fatos: FatosDoPulso = {
    temCanal: linhas.length > 0,
    temCanalNoAr: Boolean(noAr),
    ultimaAoVivo: (aoVivo?.created_at as string | null) ?? null,
    ultimoTurno,
    semTurno: semTurno ?? 0,
    historicoSemTurno: historicoSemTurno ?? 0,
    esperaMs,
  };

  return {
    ...lerPulsoDoAtendimento(fatos, agoraMs),
    ultimaAoVivo: fatos.ultimaAoVivo,
    ultimoTurno,
    semTurno: fatos.semTurno,
    historicoSemTurno: fatos.historicoSemTurno,
    sessaoNoArId: (noAr?.id as string | undefined) ?? null,
    esperaDesde,
  };
}
