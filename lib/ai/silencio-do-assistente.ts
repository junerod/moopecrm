/**
 * Uma vez por episódio: mensagens na fila e nenhum turno.
 *
 * A queda de status já avisa. Este é o outro silêncio, o de 9 dez: a sessão
 * diz WORKING, o histórico despeja a conversa, e ninguém é chamado. O aviso
 * mora num item da Central com `ref_kind` próprio — o vigia de status, ao ver
 * WORKING, fecha o que ele mesmo abriu e apagaria este se compartilhasse a marca.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { avisarAssessorAssistenteMudo } from "@/lib/assessor/avisar";

import { carregarPulso } from "./carregar-pulso";

export const REF_KIND_MUDO = "assistant_mute";

export async function vigiarSilencioDoAssistente(
  admin: SupabaseClient,
  organizationId: string,
): Promise<"avisado" | "ja_avisado" | "resolvido" | "sem_mudanca"> {
  const pulso = await carregarPulso(admin, organizationId);

  if (pulso.estado !== "mudo" || !pulso.sessaoNoArId || !pulso.esperaDesde) {
    const { data: abertos } = await admin
      .from("agent_inbox_items")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("ref_kind", REF_KIND_MUDO)
      .eq("status", "open");
    if (!abertos?.length) return "sem_mudanca";
    await admin
      .from("agent_inbox_items")
      .update({ status: "resolved" })
      .eq("organization_id", organizationId)
      .eq("ref_kind", REF_KIND_MUDO)
      .eq("status", "open");
    return "resolvido";
  }

  const { data: ja } = await admin
    .from("agent_inbox_items")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("ref_kind", REF_KIND_MUDO)
    .eq("ref_id", pulso.sessaoNoArId)
    .eq("status", "open")
    .limit(1);
  if (ja?.length) return "ja_avisado";

  await admin.from("agent_inbox_items").insert({
    organization_id: organizationId,
    kind: "channel_number_alert",
    severity: "warn",
    title: "Mensagens na fila sem o assistente",
    body: pulso.detalhe,
    ref_kind: REF_KIND_MUDO,
    ref_id: pulso.sessaoNoArId,
  });
  await avisarAssessorAssistenteMudo(admin as never, {
    organizationId,
    semTurno: pulso.semTurno,
    esperaDesde: pulso.esperaDesde,
  });
  return "avisado";
}
