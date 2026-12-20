/**
 * Conversa assumida pela equipe que fica sem resposta humana.
 *
 * O automático cala quando alguém assume. Se ninguém responde, o cliente
 * espera. Depois de 2 horas sem resposta da equipe, a conversa volta para a
 * IA e a Central ganha um aviso.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const HORAS_SEM_RESPOSTA_HUMANA = 2;
const LIMITE = 100;

export async function devolverConversasSemRespostaHumana(
  admin: SupabaseClient,
  agora = new Date(),
): Promise<{ scanned: number; devolvidas: number }> {
  const corte = new Date(agora.getTime() - HORAS_SEM_RESPOSTA_HUMANA * 60 * 60 * 1000).toISOString();
  const { data, error } = await admin
    .from("conversations")
    .select("id, organization_id, contact_id, last_inbound_at, last_outbound_at, status")
    .not("bot_silenced_until", "is", null)
    .not("last_inbound_at", "is", null)
    .lte("last_inbound_at", corte)
    .limit(LIMITE);
  if (error) throw new Error(error.message);

  const candidatas = (data ?? []) as Array<{
    id: string;
    organization_id: string;
    contact_id: string;
    last_inbound_at: string | null;
    last_outbound_at: string | null;
    status: string;
  }>;

  let devolvidas = 0;
  for (const conversa of candidatas) {
    if (conversa.status === "closed" || conversa.status === "archived") continue;
    if (!conversa.last_inbound_at) continue;
    if (
      conversa.last_outbound_at &&
      new Date(conversa.last_outbound_at).getTime() >= new Date(conversa.last_inbound_at).getTime()
    ) {
      continue;
    }

    const { data: claimed } = await admin
      .from("conversations")
      .update({
        bot_silenced_until: null,
        last_handoff_reason: null,
        status: "ai_handling",
        assignee_kind: "ai",
        assigned_to_user_id: null,
      })
      .eq("id", conversa.id)
      .eq("organization_id", conversa.organization_id)
      .not("bot_silenced_until", "is", null)
      .select("id")
      .maybeSingle();
    if (!claimed) continue;

    await admin
      .from("contacts")
      .update({ force_human: false })
      .eq("organization_id", conversa.organization_id)
      .eq("id", conversa.contact_id);

    await admin.from("agent_inbox_items").insert({
      organization_id: conversa.organization_id,
      kind: "other",
      severity: "warn",
      title: "Conversa voltou para a IA",
      body: "A equipe assumiu e não respondeu em 2 horas. A conversa voltou para o atendimento automático.",
      ref_kind: "conversation",
      ref_id: conversa.id,
    });
    devolvidas += 1;
  }

  return { scanned: candidatas.length, devolvidas };
}
