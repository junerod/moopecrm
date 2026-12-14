/**
 * Mensagem digitada no WhatsApp da empresa = a pessoa assumiu aquela conversa.
 *
 * O envio pela Inbox já gravava silêncio durável (`assumirPeloEnvioHumano`).
 * O celular só cancelava a frase que a IA já estava escrevendo. A resposta
 * seguinte — inclusive de quem a empresa procurou, como o suporte pedindo uma
 * nota — entrava como mensagem de cliente e o automático respondia no mesmo
 * número. Na tela do outro lado, a empresa parecia falar sozinha.
 *
 * Aqui o silêncio é o mesmo `'infinity'` que Assumir e Pausar gravam. A volta
 * continua sendo Devolver ao automático. Não há usuário para reclamar a
 * conversa: o aparelho não diz quem digitou. Sem dono, a caixa mostra
 * "Aguardando atendente" e o botão de devolver — o próximo passo visível.
 *
 * O eco do envio do próprio CRM não chega aqui (sai antes, em
 * `envioJaRegistrado`). O histórico importado também não: puxar o fio antigo
 * não pode calar cada conversa que um dia teve mensagem do aparelho.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { audit } from "@/lib/audit";
import { SILENCIO_DURAVEL } from "@/lib/inbox/assumir-pelo-envio";
import { registrarTrocaDeComando } from "@/lib/inbox/atividade-de-comando";
import { logger } from "@/lib/logger";

export const MOTIVO_PAUSA_PELO_CELULAR = "Pausou o automático ao escrever pelo celular";

export async function calarAutomaticoPeloCelular(entrada: {
  supabase: SupabaseClient;
  organizationId: string;
  conversationId: string;
  contactId: string;
  requestId: string;
}): Promise<{ calou: boolean }> {
  const { data, error: leuErr } = await entrada.supabase
    .from("conversations")
    .select("bot_silenced_until")
    .eq("organization_id", entrada.organizationId)
    .eq("id", entrada.conversationId)
    .maybeSingle();

  if (leuErr) {
    logger.warn("[inbox.celular] não li o silêncio — vou gravar assim mesmo", {
      conversation_id: entrada.conversationId,
      erro: leuErr.message.slice(0, 160),
    });
  } else if (data?.bot_silenced_until === SILENCIO_DURAVEL) {
    return { calou: false };
  }

  const { error } = await entrada.supabase
    .from("conversations")
    .update({
      bot_silenced_until: SILENCIO_DURAVEL,
      last_handoff_reason: MOTIVO_PAUSA_PELO_CELULAR,
    })
    .eq("organization_id", entrada.organizationId)
    .eq("id", entrada.conversationId);

  if (error) {
    logger.warn("[inbox.celular] silêncio durável não gravou", {
      conversation_id: entrada.conversationId,
      erro: error.message.slice(0, 160),
    });
    return { calou: false };
  }

  await audit({
    action: "conversation.ai_paused",
    organizationId: entrada.organizationId,
    resourceType: "conversation",
    resourceId: entrada.conversationId,
    requestId: entrada.requestId,
    metadata: { origem: "whatsapp.phone", contact_id: entrada.contactId },
  });

  await registrarTrocaDeComando({
    supabase: entrada.supabase,
    organizationId: entrada.organizationId,
    conversationId: entrada.conversationId,
    contactId: entrada.contactId,
    tipo: "conversation_ai_paused",
    actor: { type: "webhook_source", id: "whatsapp_phone" },
    motivo: MOTIVO_PAUSA_PELO_CELULAR,
    payload: { origem: "whatsapp.phone" },
  });

  return { calou: true };
}
