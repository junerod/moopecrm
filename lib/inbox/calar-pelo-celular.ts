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
 * O eco do envio do próprio CRM também chega como fromMe. Quando o id ainda
 * não foi gravado, ele passa pela deduplicação e, se calar aqui, o automático
 * para no meio do atendimento — a cliente fica sem resposta. `source: "api"`
 * é esse eco. O histórico importado também não cala: puxar o fio antigo não
 * pode calar cada conversa que um dia teve mensagem do aparelho.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { audit } from "@/lib/audit";
import { SILENCIO_DURAVEL } from "@/lib/inbox/assumir-pelo-envio";
import { registrarTrocaDeComando } from "@/lib/inbox/atividade-de-comando";
import { logger } from "@/lib/logger";

export const MOTIVO_PAUSA_PELO_CELULAR = "Pausou o automático ao escrever pelo celular";

/** Janela em que o eco do nosso envio ainda pode chegar sem o id gravado. */
const JANELA_DO_ECO_MS = 15 * 60 * 1000;

/**
 * Cala só o que saiu do celular. O envio do CRM volta com `source: "api"`.
 * Sem source, ou com o mesmo texto de um envio nosso recente, não cala:
 * parar o atendimento no chute deixa o cliente sem resposta.
 */
export function pausaPeloCelularCabe(entrada: {
  source: string | null | undefined;
  ecoDoCrm: boolean;
  consultaFalhou: boolean;
}): boolean {
  if (entrada.source === "api") return false;
  if (entrada.ecoDoCrm) return false;
  if (entrada.consultaFalhou && entrada.source !== "app") return false;
  return true;
}

function dentroDaJanela(createdAt: unknown, agora: number): boolean {
  if (typeof createdAt !== "string") return true;
  const t = Date.parse(createdAt);
  if (Number.isNaN(t)) return true;
  return agora - t < JANELA_DO_ECO_MS;
}

/** O CRM acabou de mandar este mesmo texto (atendente ou automático). */
export async function haEnvioNossoComOMesmoTexto(
  supabase: SupabaseClient,
  organizationId: string,
  conversationId: string,
  body: string,
): Promise<{ eco: boolean; falhou: boolean }> {
  const texto = body.trim();
  if (texto === "") return { eco: false, falhou: false };
  const { data, error } = await supabase
    .from("messages")
    .select("id, created_at")
    .eq("organization_id", organizationId)
    .eq("conversation_id", conversationId)
    .eq("direction", "outbound")
    .in("sent_via", ["ai", "user"])
    .eq("body", texto)
    .limit(5);
  if (error) return { eco: false, falhou: true };
  const agora = Date.now();
  const linhas = (data ?? []) as Array<{ created_at?: unknown }>;
  return { eco: linhas.some((l) => dentroDaJanela(l.created_at, agora)), falhou: false };
}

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

/**
 * A pausa do celular que na verdade foi o eco do nosso envio.
 *
 * O eco é apagado depois (`removerEcoDoProprioEnvio`); a pausa ficava. A
 * próxima mensagem do cliente relê: se o último envio que sobrou é do CRM,
 * ou se a linha do aparelho repete o texto do CRM, solta o automático antes
 * do despacho. Uma pausa de celular de verdade — texto que o CRM não mandou
 * — permanece.
 */
export async function soltarPausaSeFoiEcoDoCrm(
  supabase: SupabaseClient,
  organizationId: string,
  conversationId: string,
): Promise<boolean> {
  try {
    const { data: conversa, error: leuErr } = await supabase
      .from("conversations")
      .select("bot_silenced_until, last_handoff_reason")
      .eq("organization_id", organizationId)
      .eq("id", conversationId)
      .maybeSingle();
    if (leuErr || !conversa) return false;
    const row = conversa as { bot_silenced_until?: unknown; last_handoff_reason?: unknown };
    if (row.last_handoff_reason !== MOTIVO_PAUSA_PELO_CELULAR) return false;
    if (row.bot_silenced_until !== SILENCIO_DURAVEL) return false;

    const { data, error } = await supabase
      .from("messages")
      .select("sent_via, body, created_at")
      .eq("organization_id", organizationId)
      .eq("conversation_id", conversationId)
      .eq("direction", "outbound")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) return false;
    const linhas = (data ?? []) as Array<{ sent_via?: unknown; body?: unknown; created_at?: unknown }>;
    const tempo = (l: { created_at?: unknown }) => {
      if (typeof l.created_at !== "string") return 0;
      const t = Date.parse(l.created_at);
      return Number.isNaN(t) ? 0 : t;
    };
    const nossosTextos = new Set(
      linhas
        .filter((l) => l.sent_via === "ai" || l.sent_via === "user")
        .map((l) => (typeof l.body === "string" ? l.body.trim() : ""))
        .filter((t) => t !== ""),
    );
    const doCrm = linhas.filter((l) => l.sent_via === "ai" || l.sent_via === "user");
    const doAparelho = linhas.filter((l) => l.sent_via === "external_device");
    const ultimoCrm = doCrm.reduce((m, l) => Math.max(m, tempo(l)), 0);
    const ultimoDoAparelho = doAparelho.reduce((m, l) => Math.max(m, tempo(l)), 0);
    const textoDoAparelho = doAparelho.find((l) => tempo(l) === ultimoDoAparelho && ultimoDoAparelho > 0);
    const texto =
      textoDoAparelho && typeof textoDoAparelho.body === "string" ? textoDoAparelho.body.trim() : "";
    // O eco ou já foi apagado (sobra o envio do CRM) ou ainda está lá, com o
    // mesmo texto. Uma frase do celular que o CRM não mandou fica calada.
    const eco =
      nossosTextos.size > 0 &&
      (doAparelho.length === 0 ||
        (texto !== "" && nossosTextos.has(texto)) ||
        ultimoDoAparelho <= ultimoCrm);
    if (!eco) return false;

    const { error: soltouErr } = await supabase
      .from("conversations")
      .update({ bot_silenced_until: null, last_handoff_reason: null })
      .eq("organization_id", organizationId)
      .eq("id", conversationId);
    if (soltouErr) {
      logger.warn("[inbox.celular] pausa falsa não soltou", {
        conversation_id: conversationId,
        erro: soltouErr.message.slice(0, 160),
      });
      return false;
    }
    logger.info("[inbox.celular] pausa do celular era o eco do nosso envio — automático solto", {
      conversation_id: conversationId,
    });
    return true;
  } catch (err) {
    logger.warn("[inbox.celular] não conferi se a pausa era eco", {
      conversation_id: conversationId,
      erro: err instanceof Error ? err.message.slice(0, 160) : "erro",
    });
    return false;
  }
}
