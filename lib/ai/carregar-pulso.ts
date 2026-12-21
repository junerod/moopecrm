/**
 * Fatos do pulso, lidos com o cliente admin e filtrados pela organização
 * que a sessão já resolveu. `job_queue` não é tabela do browser.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { decidirAPartirDosFatos, fatosDeLinha } from "@/lib/inbox/ler-comando";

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

  // Conversa com humano no comando ou automático pausado não chama turno.
  // Contar essas mensagens como "assistente mudo" dispara alarme falso:
  // o WhatsApp avisou o CRM, e o CRM calou a IA de propósito.
  const pendentes = await inboundSemTurnoQuePedemAssistente(admin, organizationId, corte);
  const semTurno = pendentes.length;
  const historicoSemTurno = pendentes.filter((m) => m.historico).length;

  const { data: aoVivo } = await admin
    .from("messages")
    .select("created_at")
    .eq("organization_id", organizationId)
    .eq("direction", "inbound")
    .or("metadata->>historico.is.null,metadata->>historico.neq.true")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const esperaDesde = pendentes[0]?.created_at ?? null;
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

const LIMITE_PENDENTES = 500;

async function inboundSemTurnoQuePedemAssistente(
  admin: SupabaseClient,
  organizationId: string,
  corte: string,
): Promise<Array<{ created_at: string; historico: boolean }>> {
  const { data: mensagens } = await admin
    .from("messages")
    .select("conversation_id, created_at, metadata")
    .eq("organization_id", organizationId)
    .eq("direction", "inbound")
    .gt("created_at", corte)
    .order("created_at", { ascending: true })
    .limit(LIMITE_PENDENTES);

  const linhas = (mensagens ?? []) as Array<{
    conversation_id: string | null;
    created_at: string;
    metadata: { historico?: unknown } | null;
  }>;
  const conversaIds = [...new Set(linhas.map((m) => m.conversation_id).filter(Boolean))] as string[];
  if (conversaIds.length === 0) return [];

  const { data: conversas } = await admin
    .from("conversations")
    .select("id, status, assigned_to_user_id, assignee_kind, bot_silenced_until, contact_id")
    .eq("organization_id", organizationId)
    .in("id", conversaIds);

  const conversaPorId = new Map(
    ((conversas ?? []) as Array<{
      id: string;
      status: string | null;
      assigned_to_user_id: string | null;
      assignee_kind: string | null;
      bot_silenced_until: unknown;
      contact_id: string | null;
    }>).map((c) => [c.id, c]),
  );
  const contatoIds = [
    ...new Set(
      [...conversaPorId.values()].map((c) => c.contact_id).filter(Boolean),
    ),
  ] as string[];
  const { data: contatos } = contatoIds.length
    ? await admin
        .from("contacts")
        .select("id, force_human, is_blocked")
        .eq("organization_id", organizationId)
        .in("id", contatoIds)
    : { data: [] };
  const contatoPorId = new Map(
    ((contatos ?? []) as Array<{
      id: string;
      force_human: boolean | null;
      is_blocked: boolean | null;
    }>).map((c) => [c.id, c]),
  );

  const agora = new Date();
  return linhas
    .filter((mensagem) => {
      if (!mensagem.conversation_id) return true;
      const conversa = conversaPorId.get(mensagem.conversation_id);
      if (!conversa) return true;
      const contato = conversa.contact_id ? contatoPorId.get(conversa.contact_id) : undefined;
      const fatos = fatosDeLinha({
        status: conversa.status,
        assigned_to_user_id: conversa.assigned_to_user_id,
        assignee_kind: conversa.assignee_kind,
        bot_silenced_until: conversa.bot_silenced_until,
        force_human: contato?.force_human ?? null,
        is_blocked: contato?.is_blocked ?? null,
      });
      return decidirAPartirDosFatos(fatos, agora).permitido;
    })
    .map((mensagem) => ({
      created_at: mensagem.created_at,
      historico: mensagem.metadata?.historico === true || mensagem.metadata?.historico === "true",
    }));
}
