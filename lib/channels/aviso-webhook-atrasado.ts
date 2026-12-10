/**
 * Uma vez por episódio: o aparelho está na frente do CRM.
 *
 * `ref_kind` próprio para o vigia de status, ao ver WORKING, não fechar este
 * aviso — WORKING é exatamente o estado em que o webhook mente.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { avisarAssessorWebhookAtrasado } from "@/lib/assessor/avisar";

export const REF_KIND_WEBHOOK = "webhook_gap";

export async function sincronizarAvisoDeWebhook(
  admin: SupabaseClient,
  entrada: {
    organizationId: string;
    channelSessionId: string;
    apelido: string;
    atrasado: boolean;
  },
): Promise<"avisado" | "ja_avisado" | "resolvido" | "sem_mudanca"> {
  if (!entrada.atrasado) {
    const { data: abertos } = await admin
      .from("agent_inbox_items")
      .select("id")
      .eq("organization_id", entrada.organizationId)
      .eq("ref_kind", REF_KIND_WEBHOOK)
      .eq("ref_id", entrada.channelSessionId)
      .eq("status", "open");
    if (!abertos?.length) return "sem_mudanca";
    await admin
      .from("agent_inbox_items")
      .update({ status: "resolved" })
      .eq("organization_id", entrada.organizationId)
      .eq("ref_kind", REF_KIND_WEBHOOK)
      .eq("ref_id", entrada.channelSessionId)
      .eq("status", "open");
    return "resolvido";
  }

  const { data: ja } = await admin
    .from("agent_inbox_items")
    .select("id")
    .eq("organization_id", entrada.organizationId)
    .eq("ref_kind", REF_KIND_WEBHOOK)
    .eq("ref_id", entrada.channelSessionId)
    .eq("status", "open")
    .limit(1);
  if (ja?.length) return "ja_avisado";

  await admin.from("agent_inbox_items").insert({
    organization_id: entrada.organizationId,
    kind: "channel_number_alert",
    severity: "warn",
    title: `Conexão "${entrada.apelido}": as mensagens novas não estão chegando`,
    body: "O WhatsApp segue no ar, mas o aviso da mensagem não chega no CRM. A fila não mostra o que o cliente acabou de escrever.",
    ref_kind: REF_KIND_WEBHOOK,
    ref_id: entrada.channelSessionId,
  });
  await avisarAssessorWebhookAtrasado(admin as never, {
    organizationId: entrada.organizationId,
    apelido: entrada.apelido,
    channelSessionId: entrada.channelSessionId,
  });
  return "avisado";
}
