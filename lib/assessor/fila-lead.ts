import type { SupabaseClient } from "@supabase/supabase-js";

import type { EventRow, HandlerResult } from "@/lib/event-log/dispatcher";
import { logger } from "@/lib/logger";

import { chamarAssessor } from "./cliente";
import {
  CONSUMER_ALERTA_LEAD,
  EVENTO_ALERTA_LEAD,
  PRESO_DEPOIS_MS,
  chaveTelefone,
  destinosLiberadosDoLead,
  fecharTentativa,
  lerPayloadAlerta,
  soEnviaParaLiberados,
  statusDepoisDaTentativa,
  type EntregaDeLead,
  type PayloadAlertaLead,
} from "./destino";
import { avisarPeloWhatsappDoCrm } from "./aviso-canal";
import { lerAssessorNasSettings } from "./config";
import { telefonesQueFaltaram } from "./fanout";

type Admin = SupabaseClient;

/**
 * `processing` que passou do prazo volta para `pending`.
 * Sem isto, um processo que morre no meio do envio deixa o lead preso.
 */
export async function recolocarAlertasDeLeadPresos(
  admin: Admin,
  agora = Date.now(),
): Promise<void> {
  const limite = new Date(agora - PRESO_DEPOIS_MS).toISOString();
  const { error } = await admin
    .from("event_log")
    .update({
      status: "pending",
      next_attempt_at: new Date(agora).toISOString(),
      updated_at: new Date(agora).toISOString(),
    })
    .eq("event_type", EVENTO_ALERTA_LEAD)
    .eq("status", "processing")
    .lt("updated_at", limite);
  if (error) {
    logger.warn("assessor: não recoloquei alerta de lead preso", {
      detail: error.message.slice(0, 160),
    });
  }
}

async function liberadosAgora(
  admin: Admin,
  organizationId: string,
): Promise<{ ok: true; phones: string[] } | { ok: false }> {
  const { data: org, error } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (error) {
    logger.warn("assessor: não li o cadastro para o alerta de lead", {
      organization_id: organizationId,
      detail: error.message.slice(0, 160),
    });
    // Cadastro ilegível não é lista vazia: lista vazia encerraria o aviso.
    return { ok: false };
  }
  return { ok: true, phones: destinosLiberadosDoLead(lerAssessorNasSettings(org?.settings).contacts) };
}

async function enviarLeva(
  admin: Admin,
  organizationId: string,
  aviso: PayloadAlertaLead,
  phones: string[],
  liberados: string[],
): Promise<EntregaDeLead[]> {
  const permitidos = soEnviaParaLiberados(phones, liberados);
  if (!permitidos.length) return [];

  const sent = await chamarAssessor(
    {
      action: "alert",
      phones: permitidos,
      line_label: aviso.line_label,
      client_name: aviso.client_name,
      client_phone: aviso.client_phone,
      preview: aviso.preview.slice(0, 180),
      organization: aviso.organization,
      conversation_id: aviso.conversation_id,
    },
    45000,
  );
  const faltaram = telefonesQueFaltaram(sent, permitidos);
  const peloCrm = faltaram.length
    ? await avisarPeloWhatsappDoCrm(admin, organizationId, faltaram, aviso.texto, liberados)
    : [];
  const crmOk = new Set(peloCrm.filter((r) => r.ok).map((r) => chaveTelefone(r.phone)));
  return permitidos.map((phone) => {
    const chave = chaveTelefone(phone);
    const faltou = faltaram.some((f) => chaveTelefone(f) === chave);
    return { phone, ok: !faltou || crmOk.has(chave) };
  });
}

/**
 * Uma tentativa. Grava quem já recebeu antes de devolver, para o retry não
 * repetir. Quem não está mais liberado no cadastro sai da leva.
 */
export async function executarEntrega(admin: Admin, row: EventRow): Promise<HandlerResult> {
  const aviso = lerPayloadAlerta(row.payload);
  if (!aviso) {
    return { consumer_key: CONSUMER_ALERTA_LEAD, status: "skipped", detail: "payload_invalido" };
  }
  const leitura = await liberadosAgora(admin, row.organization_id);
  if (!leitura.ok) {
    return {
      consumer_key: CONSUMER_ALERTA_LEAD,
      status: "retry",
      retry_at: new Date(Date.now() + 60_000).toISOString(),
      detail: "cadastro_indisponivel",
    };
  }
  const liberados = leitura.phones;
  const pendentes = soEnviaParaLiberados(
    liberados.filter((p) => !aviso.entregues.some((e) => chaveTelefone(e) === chaveTelefone(p))),
    liberados,
  );
  const resultados = pendentes.length
    ? await enviarLeva(admin, row.organization_id, aviso, pendentes, liberados)
    : [];
  const fechamento = fecharTentativa({
    liberados,
    entreguesAntes: aviso.entregues,
    resultados,
    agora: Date.now(),
  });
  const { error } = await admin
    .from("event_log")
    .update({
      payload: { ...row.payload, entregues: fechamento.entregues },
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    .eq("organization_id", row.organization_id);
  if (error) {
    logger.warn("assessor: não gravei quem já recebeu o alerta de lead", {
      organization_id: row.organization_id,
      detail: error.message.slice(0, 160),
    });
    return {
      consumer_key: CONSUMER_ALERTA_LEAD,
      status: "retry",
      retry_at: new Date(Date.now() + 60_000).toISOString(),
      detail: "gravacao_falhou",
    };
  }
  return {
    consumer_key: CONSUMER_ALERTA_LEAD,
    status: fechamento.status === "ok" ? "ok" : "retry",
    retry_at: fechamento.retry_at,
    detail: fechamento.detail,
  };
}

async function aplicarResultado(
  admin: Admin,
  row: { id: string; organization_id: string; consumed_by: string[] },
  result: HandlerResult,
): Promise<void> {
  const agora = new Date().toISOString();
  if (result.status === "retry") {
    await admin
      .from("event_log")
      .update({
        status: statusDepoisDaTentativa("retry"),
        next_attempt_at: result.retry_at ?? new Date(Date.now() + 60_000).toISOString(),
        last_error: result.detail ?? "aguardando_envio",
        updated_at: agora,
      })
      .eq("id", row.id)
      .eq("organization_id", row.organization_id)
      .eq("status", "processing");
    return;
  }
  const consumed = [...new Set([...row.consumed_by, result.consumer_key])];
  await admin
    .from("event_log")
    .update({
      status: statusDepoisDaTentativa("ok"),
      consumed_by: consumed,
      updated_at: agora,
    })
    .eq("id", row.id)
    .eq("organization_id", row.organization_id)
    .eq("status", "processing");
}

async function reivindicar(
  admin: Admin,
  eventId: string,
  organizationId: string,
): Promise<EventRow | null> {
  const { data, error } = await admin
    .from("event_log")
    .update({ status: "processing", updated_at: new Date().toISOString() })
    .eq("id", eventId)
    .eq("organization_id", organizationId)
    .eq("event_type", EVENTO_ALERTA_LEAD)
    .eq("status", "pending")
    .select(
      "id, organization_id, event_type, entity_kind, entity_id, payload, metadata, consumed_by, attempts, created_at",
    );
  if (error || !data?.length) return null;
  return data[0] as unknown as EventRow;
}

/** Tenta agora. Se outra instância já pegou a linha, não envia de novo. */
export async function acordarAlertaDeLead(
  admin: Admin,
  eventId: string,
  organizationId: string,
): Promise<void> {
  const row = await reivindicar(admin, eventId, organizationId);
  if (!row) return;
  let result: HandlerResult;
  try {
    result = await executarEntrega(admin, row);
  } catch (err) {
    logger.warn("assessor: tentativa do alerta de lead falhou", {
      organization_id: organizationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
    result = {
      consumer_key: CONSUMER_ALERTA_LEAD,
      status: "retry",
      retry_at: new Date(Date.now() + 60_000).toISOString(),
      detail: "excecao",
    };
  }
  await aplicarResultado(admin, { ...row, consumed_by: row.consumed_by ?? [] }, result);
}

export type PedidoAlertaLead = {
  organizationId: string;
  conversationId: string;
  texto: string;
  clientName: string;
  clientPhone: string | null;
  preview: string;
  organization: string;
  lineLabel: string | null;
};

/**
 * Uma linha por conversa. Se já está na fila, só acorda. Se já saiu, não
 * manda outra vez.
 */
export async function enfileirarAlertaDeLead(admin: Admin, pedido: PedidoAlertaLead): Promise<void> {
  await recolocarAlertasDeLeadPresos(admin);

  const { data: existentes, error: erroBusca } = await admin
    .from("event_log")
    .select("id, status")
    .eq("organization_id", pedido.organizationId)
    .eq("event_type", EVENTO_ALERTA_LEAD)
    .eq("entity_id", pedido.conversationId)
    .in("status", ["pending", "processing", "done"])
    .limit(1);
  if (erroBusca) {
    logger.warn("assessor: não conferi a fila do alerta de lead", {
      organization_id: pedido.organizationId,
      detail: erroBusca.message.slice(0, 160),
    });
  }
  const ja = existentes?.[0];
  if (ja?.status === "done" || ja?.status === "processing") return;
  if (ja?.status === "pending") {
    await acordarAlertaDeLead(admin, ja.id, pedido.organizationId);
    return;
  }

  const payload: PayloadAlertaLead = {
    texto: pedido.texto,
    conversation_id: pedido.conversationId,
    client_name: pedido.clientName,
    client_phone: pedido.clientPhone,
    preview: pedido.preview,
    organization: pedido.organization,
    line_label: pedido.lineLabel,
    entregues: [],
  };
  const { data: criado, error } = await admin.rpc("emit_event", {
    p_organization_id: pedido.organizationId,
    p_event_type: EVENTO_ALERTA_LEAD,
    p_entity_kind: "conversation",
    p_entity_id: pedido.conversationId,
    p_payload: payload,
    p_metadata: { source: "assessor.lead" },
  });
  if (error || typeof criado !== "string") {
    logger.error("assessor: alerta de lead não entrou na fila", {
      organization_id: pedido.organizationId,
      conversation_id: pedido.conversationId,
      detail: error?.message?.slice(0, 160) ?? "sem_id",
    });
    // Sem a linha, a retentativa não existe. Uma tentativa direta ainda sai
    // só para o cadastro, pela sessão da própria organização.
    const leitura = await liberadosAgora(admin, pedido.organizationId);
    if (!leitura.ok) return;
    const aviso: PayloadAlertaLead = { ...payload, entregues: [] };
    await enviarLeva(admin, pedido.organizationId, aviso, leitura.phones, leitura.phones).catch(
      (err: unknown) => {
        logger.error("assessor: alerta de lead não saiu nem pela tentativa direta", {
          organization_id: pedido.organizationId,
          detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
        });
      },
    );
    return;
  }
  await acordarAlertaDeLead(admin, criado, pedido.organizationId);
}
