import { logger } from "@/lib/logger";
import type { createAdminClient } from "@/lib/supabase/admin";

import { chamarAssessor } from "./cliente";
import { destinosLiberadosDoLead } from "./destino";
import { enfileirarAlertaDeLead } from "./fila-lead";
import { avisarPeloWhatsappDoCrm } from "./aviso-canal";
import { telefonesQueFaltaram } from "./fanout";
import {
  destinatariosDaCopia,
  destinatariosDaQueda,
  destinatariosDaResposta,
  destinatariosDoAviso,
  deveAvisarQueda,
  deveAvisarResposta,
  lerAssessorNasSettings,
  rotuloDaLinha,
  textoDaCopia,
  type LadoDaCopia,
} from "./config";
import { chaveTelefone } from "./destino";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Só a organização que TEM a linha comercial da MOOPE é o fluxo comercial.
 * Um e-mail da MOOPE como membro de um cliente não transforma o cliente
 * nisso: lead do escritório não pode cair no assessor de outra conta.
 */
async function estaNoFluxoComercialMoope(admin: Admin, organizationId: string): Promise<boolean> {
  const { data } = await admin
    .from("channel_sessions")
    .select("phone_number")
    .eq("organization_id", organizationId)
    .is("archived_at", null);
  return (data ?? []).some((s) => rotuloDaLinha(s.phone_number) !== null);
}

/**
 * Primeira mensagem de um cliente → WhatsApp de quem está no cadastro com
 * alerta de lead. Não entra número de fora dessa lista. Se não sair na hora,
 * fica na fila e tenta de novo. Nunca derruba a ingestão.
 */
export async function avisarAssessorSeClienteNovo(
  admin: Admin,
  entrada: {
    organizationId: string;
    contactId: string;
    conversationId: string;
    channelSessionId?: string;
    texto: string | null;
    nomeDoContato: string | null;
  },
): Promise<void> {
  try {
    const { count, error: countErr } = await admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", entrada.organizationId)
      .eq("conversation_id", entrada.conversationId)
      .eq("direction", "inbound");
    if (countErr) {
      logger.warn("assessor: não contei as mensagens do cliente novo", {
        organization_id: entrada.organizationId,
        conversation_id: entrada.conversationId,
        detail: countErr.message.slice(0, 160),
      });
      return;
    }
    if (count !== 1) return;

    const { data: org } = await admin
      .from("organizations")
      .select("display_name, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();
    const cfg = lerAssessorNasSettings(org?.settings);
    const fluxoComercial = await estaNoFluxoComercialMoope(admin, entrada.organizationId);
    const phones = destinosLiberadosDoLead(cfg.contacts).filter(
      (phone) =>
        !destinatariosDaCopia(cfg.contacts).some(
          (copia) => chaveTelefone(copia) === chaveTelefone(phone),
        ),
    );
    if (!phones.length) return;

    let lineLabel: string | null = null;
    if (fluxoComercial && entrada.channelSessionId) {
      const { data: sessao } = await admin
        .from("channel_sessions")
        .select("phone_number")
        .eq("id", entrada.channelSessionId)
        .maybeSingle();
      const linha = rotuloDaLinha(sessao?.phone_number);
      lineLabel = linha ? `${linha.rotulo} · ${linha.display}` : null;
    }

    const { data: contato } = await admin
      .from("contacts")
      .select("display_name, name, phone_number")
      .eq("id", entrada.contactId)
      .eq("organization_id", entrada.organizationId)
      .maybeSingle();

    const nomeCliente =
      contato?.display_name || contato?.name || entrada.nomeDoContato || "Cliente";
    const foneCliente = contato?.phone_number || "";
    const texto = [
      "🔔 *Cliente novo no MOOPE CRM*",
      lineLabel ? `📥 Entrou pelo *${lineLabel}*` : null,
      `👤 *${nomeCliente}*${foneCliente ? ` · ${foneCliente}` : ""}`,
      (entrada.texto || "").trim()
        ? `💬 ${(entrada.texto || "").trim().slice(0, 180)}`
        : "💬 Mandou a primeira mensagem.",
      "Entre no MOOPE CRM e responda por lá.",
      "_Não precisa responder neste WhatsApp._",
    ]
      .filter((l): l is string => Boolean(l))
      .join("\n");
    await enfileirarAlertaDeLead(admin, {
      organizationId: entrada.organizationId,
      conversationId: entrada.conversationId,
      texto,
      clientName: nomeCliente,
      clientPhone: foneCliente || null,
      preview: (entrada.texto || "").slice(0, 180),
      organization: org?.display_name || "CRM",
      lineLabel,
    });
  } catch (err) {
    logger.warn("assessor: aviso de cliente novo falhou", {
      organization_id: entrada.organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
  }
}

/**
 * O lead escreveu de novo, e a mensagem anterior era nossa.
 * Alerta separado do cliente novo. Só sai se o dono ligou o alerta de resposta.
 */
export async function avisarAssessorSeLeadRespondeu(
  admin: Admin,
  entrada: {
    organizationId: string;
    contactId: string;
    conversationId: string;
    messageId: string | null;
    texto: string | null;
    nomeDoContato: string | null;
  },
): Promise<void> {
  try {
    if (!entrada.messageId) return;
    const { count, error: countErr } = await admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", entrada.organizationId)
      .eq("conversation_id", entrada.conversationId)
      .eq("direction", "inbound");
    if (countErr || count == null || count < 2) return;

    const { data: recentes } = await admin
      .from("messages")
      .select("direction")
      .eq("organization_id", entrada.organizationId)
      .eq("conversation_id", entrada.conversationId)
      .order("created_at", { ascending: false })
      .limit(2);
    const anterior = recentes?.[1]?.direction;
    if (anterior !== "outbound") return;

    const { data: org } = await admin
      .from("organizations")
      .select("display_name, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();
    const cfg = lerAssessorNasSettings(org?.settings);
    const fluxoComercial = await estaNoFluxoComercialMoope(admin, entrada.organizationId);
    const phones = destinatariosDaResposta(cfg.contacts, { fluxoComercial }).filter(
      (phone) =>
        !destinatariosDaCopia(cfg.contacts).some(
          (copia) => chaveTelefone(copia) === chaveTelefone(phone),
        ),
    );
    if (!phones.length) return;
    if (!deveAvisarResposta({
      replyEnabled: true,
      phone: phones[0],
      inboundCount: count,
      anteriorEraNosso: true,
    })) {
      return;
    }

    const { data: contato } = await admin
      .from("contacts")
      .select("display_name, name, phone_number")
      .eq("id", entrada.contactId)
      .eq("organization_id", entrada.organizationId)
      .maybeSingle();
    const nomeCliente =
      contato?.display_name || contato?.name || entrada.nomeDoContato || "Lead";
    const foneCliente = contato?.phone_number || "";
    const sent = await chamarAssessor({
      action: "alert",
      notice: "reply",
      phones,
      client_name: nomeCliente,
      client_phone: foneCliente || null,
      preview: (entrada.texto || "").slice(0, 180),
      organization: org?.display_name || "CRM",
      conversation_id: entrada.conversationId,
      event_id: entrada.messageId,
    }, 45000);
    const falhou = telefonesQueFaltaram(sent, phones);
    if (falhou.length) {
      const texto = [
        "💬 *Lead respondeu no CRM*",
        `👤 *${nomeCliente}*${foneCliente ? ` · ${foneCliente}` : ""}`,
        (entrada.texto || "").trim()
          ? `💬 ${(entrada.texto || "").trim().slice(0, 180)}`
          : "💬 Mandou outra mensagem.",
        "Entre no CRM e responda por lá.",
      ].join("\n");
      await avisarPeloWhatsappDoCrm(admin, entrada.organizationId, falhou, texto, phones);
      logger.warn("assessor: aviso de resposta não saiu pelo Assessor", {
        organization_id: entrada.organizationId,
        error: sent.error,
        phones: falhou.length,
      });
    }
  } catch (err) {
    logger.warn("assessor: aviso de resposta falhou", {
      organization_id: entrada.organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
  }
}

export function textoDoAvisoWhatsappCaiu(entrada: {
  apelido: string;
  status: string;
  organization: string;
}): string {
  return [
    "⚠️ *WhatsApp do CRM caiu*",
    `Empresa: *${entrada.organization}*`,
    `Conexão: *${entrada.apelido}* (${entrada.status})`,
    "Nenhuma mensagem entra nem sai por esta linha até ela voltar.",
    "Abra o CRM em Conexões e reconecte — se pedir QR, escaneie de novo.",
    "_Não precisa responder neste WhatsApp._",
  ].join("\n");
}

/**
 * A conexão caiu de verdade — avisa quem está na lista do Meu Assessor.
 * Uma vez por episódio: quem chama já deduplicou. Oscilação de rede não entra.
 */
export async function avisarAssessorWhatsappCaiu(
  admin: Admin,
  entrada: {
    organizationId: string;
    apelido: string;
    status: string;
    episodio: string;
  },
): Promise<void> {
  if (!deveAvisarQueda(entrada.episodio)) return;
  try {
    const { data: org } = await admin
      .from("organizations")
      .select("display_name, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();
    const cfg = lerAssessorNasSettings(org?.settings);
    const fluxoComercial = await estaNoFluxoComercialMoope(admin, entrada.organizationId);
    const phones = destinatariosDoAviso({
      fluxoComercial,
      phones: destinatariosDaQueda(cfg.contacts),
    });
    if (!phones.length) return;

    const organization = org?.display_name || "CRM";
    const status = entrada.status || entrada.episodio;
    const texto = textoDoAvisoWhatsappCaiu({
      apelido: entrada.apelido,
      status,
      organization,
    });
    const sent = await chamarAssessor({
      action: "alert",
      notice: "whatsapp_down",
      phones,
      organization,
      preview: texto.slice(0, 800),
      event_id: `${entrada.organizationId}:${entrada.episodio}:${entrada.apelido}`,
    }, 45000);
    const falhou = telefonesQueFaltaram(sent, phones);
    if (falhou.length) {
      await avisarPeloWhatsappDoCrm(admin, entrada.organizationId, falhou, texto, phones);
    }
    if (!sent.ok) {
      logger.warn("assessor: aviso de WhatsApp caído não saiu", {
        organization_id: entrada.organizationId,
        error: sent.error,
        phones: phones.length,
      });
    }
  } catch (err) {
    logger.warn("assessor: aviso de WhatsApp caído falhou", {
      organization_id: entrada.organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
  }
}

/**
 * O número segue no ar e mesmo assim o assistente não é chamado.
 *
 * Distinto da queda: reconectar o QR não é o conselho, porque a sessão pode
 * estar WORKING. O texto diz isso. O `notice` reusa `whatsapp_down` — é o
 * aviso que o Meu Assessor já entrega. Um notice novo seria descartado por
 * um parceiro que só conhece os três de hoje.
 */
export function textoDoAvisoAssistenteMudo(entrada: {
  organization: string;
  semTurno: number;
}): string {
  const n = entrada.semTurno;
  return [
    "⚠️ *O assistente não foi chamado*",
    `Empresa: *${entrada.organization}*`,
    `${n} ${n === 1 ? "mensagem entrou" : "mensagens entraram"} na fila sem a inteligência artificial.`,
    "O WhatsApp pode continuar aparecendo como conectado. A mensagem chegou no CRM, mas o turno da inteligência não abriu.",
    "Abra Execuções de IA, aba Agora, para ver desde quando.",
    "_Não precisa responder neste WhatsApp._",
  ].join("\n");
}

export async function avisarAssessorAssistenteMudo(
  admin: Admin,
  entrada: {
    organizationId: string;
    semTurno: number;
    /** ISO da mensagem mais antiga ainda sem turno. Fecha o episódio. */
    esperaDesde: string;
  },
): Promise<void> {
  try {
    const { data: org } = await admin
      .from("organizations")
      .select("display_name, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();
    const cfg = lerAssessorNasSettings(org?.settings);
    const phones = destinatariosDaQueda(cfg.contacts);
    if (!phones.length) return;

    const organization = org?.display_name || "CRM";
    const texto = textoDoAvisoAssistenteMudo({
      organization,
      semTurno: entrada.semTurno,
    });
    const sent = await chamarAssessor(
      {
        action: "alert",
        notice: "whatsapp_down",
        phones,
        organization,
        preview: texto.slice(0, 800),
        event_id: `${entrada.organizationId}:mudo:${entrada.esperaDesde}`,
      },
      45000,
    );
    const falhou = telefonesQueFaltaram(sent, phones);
    if (falhou.length) {
      await avisarPeloWhatsappDoCrm(admin, entrada.organizationId, falhou, texto, phones);
    }
    if (!sent.ok) {
      logger.warn("assessor: aviso de assistente mudo não saiu", {
        organization_id: entrada.organizationId,
        error: sent.error,
        phones: phones.length,
      });
    }
  } catch (err) {
    logger.warn("assessor: aviso de assistente mudo falhou", {
      organization_id: entrada.organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
  }
}

export function textoDoAvisoWebhookAtrasado(entrada: {
  organization: string;
  apelido: string;
}): string {
  return [
    "⚠️ *As mensagens novas não estão chegando*",
    `Empresa: *${entrada.organization}*`,
    `Conexão: *${entrada.apelido}*`,
    "O WhatsApp aparece no ar, mas o aviso da mensagem falhou em sequência. O cliente escreveu e o CRM ainda não viu.",
    "Abra Execuções de IA, aba Agora.",
    "_Não precisa responder neste WhatsApp._",
  ].join("\n");
}

export async function avisarAssessorWebhookAtrasado(
  admin: Admin,
  entrada: { organizationId: string; apelido: string; channelSessionId: string },
): Promise<void> {
  try {
    const { data: org } = await admin
      .from("organizations")
      .select("display_name, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();
    const cfg = lerAssessorNasSettings(org?.settings);
    const phones = destinatariosDaQueda(cfg.contacts);
    if (!phones.length) return;

    const organization = org?.display_name || "CRM";
    const texto = textoDoAvisoWebhookAtrasado({
      organization,
      apelido: entrada.apelido,
    });
    const sent = await chamarAssessor(
      {
        action: "alert",
        notice: "whatsapp_down",
        phones,
        organization,
        preview: texto.slice(0, 800),
        event_id: `${entrada.organizationId}:webhook:${entrada.channelSessionId}`,
      },
      45000,
    );
    const falhou = telefonesQueFaltaram(sent, phones);
    if (falhou.length) {
      await avisarPeloWhatsappDoCrm(admin, entrada.organizationId, falhou, texto, phones);
    }
    if (!sent.ok) {
      logger.warn("assessor: aviso de webhook atrasado não saiu", {
        organization_id: entrada.organizationId,
        error: sent.error,
      });
    }
  } catch (err) {
    logger.warn("assessor: aviso de webhook atrasado falhou", {
      organization_id: entrada.organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
  }
}

/**
 * Cópia de cada mensagem para quem ligou o acompanhamento.
 * Uma chave por mensagem: a segunda resposta da mesma conversa também sai.
 * Nunca derruba o envio nem a ingestão.
 */
export async function avisarAssessorCopiaDaMensagem(
  admin: Admin,
  entrada: {
    organizationId: string;
    contactId: string;
    conversationId: string;
    messageId: string | null;
    texto: string | null;
    tipo?: string | null;
    lado: LadoDaCopia;
    nomeDoContato: string | null;
  },
): Promise<void> {
  try {
    if (!entrada.messageId) return;

    const { data: conversa } = await admin
      .from("conversations")
      .select("is_group")
      .eq("id", entrada.conversationId)
      .eq("organization_id", entrada.organizationId)
      .maybeSingle();
    if (conversa?.is_group) return;

    const { data: org } = await admin
      .from("organizations")
      .select("display_name, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();
    const cfg = lerAssessorNasSettings(org?.settings);
    const phones = destinatariosDaCopia(cfg.contacts);
    if (!phones.length) return;

    const { data: contato } = await admin
      .from("contacts")
      .select("display_name, name, phone_number")
      .eq("id", entrada.contactId)
      .eq("organization_id", entrada.organizationId)
      .maybeSingle();
    const nomeCliente =
      contato?.display_name || contato?.name || entrada.nomeDoContato || "Cliente";
    const foneCliente = contato?.phone_number || "";
    const organization = org?.display_name || "CRM";
    const texto = textoDaCopia({
      organization,
      nome: nomeCliente,
      fone: foneCliente,
      lado: entrada.lado,
      texto: entrada.texto,
      tipo: entrada.tipo,
    });
    const sent = await chamarAssessor(
      {
        action: "alert",
        notice: "copy",
        phones,
        client_name: nomeCliente,
        client_phone: foneCliente || null,
        preview: texto.slice(0, 800),
        organization,
        conversation_id: entrada.conversationId,
        event_id: entrada.messageId,
      },
      45000,
    );
    const falhou = telefonesQueFaltaram(sent, phones);
    if (falhou.length) {
      await avisarPeloWhatsappDoCrm(admin, entrada.organizationId, falhou, texto, phones);
      logger.warn("assessor: cópia da mensagem não saiu pelo Assessor", {
        organization_id: entrada.organizationId,
        error: sent.error,
        phones: falhou.length,
      });
    }
  } catch (err) {
    logger.warn("assessor: cópia da mensagem falhou", {
      organization_id: entrada.organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
  }
}
