/**
 * Envio comercial de campanha pelo seam de canal.
 *
 * Mora aqui porque pergunta capabilities e chama adapter — feature nenhuma
 * nomeia provider. Canal com banRisk não faz disparo frio: só envia no fio
 * que já existe naquele número (`somenteConversaExistente`).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { capabilitiesOf } from "@/lib/channels/capabilities";
import { getAdapter } from "@/lib/channels/index";
import { sendTemplateForSession } from "@/lib/channels/meta/send-template-for-session";
import type { ChannelProvider, OutboundKind } from "@/lib/channels/types";

export interface PedidoDeEnvioWhatsappCampanha {
  organizationId: string;
  provider: ChannelProvider;
  sessionRef: string;
  to: string;
  body: string;
  templateName?: string | null;
  templateLanguage?: string | null;
  templateValues?: Record<string, string>;
  media?: {
    url: string;
    filename?: string;
    kind: "image" | "video" | "audio" | "document";
    mime?: string;
  } | null;
  /** QR: só depois de achar conversa neste número. */
  somenteConversaExistente?: boolean;
  waIdentity?: string | null;
  waLid?: string | null;
}

export type ResultadoEnvioWhatsappCampanha =
  | { ok: true; via: "real"; externalId: string | null }
  | { ok: false; reason: string; via: "real" };

export function campanhaComercialPermitidaPelasCaps(provider: ChannelProvider): boolean {
  const caps = capabilitiesOf(provider);
  return caps.requiresTemplates && !caps.banRisk;
}

export function campanhaExigeTemplatePelasCaps(provider: ChannelProvider): boolean {
  return capabilitiesOf(provider).requiresTemplates;
}

export function midiaPermitidaPelasCaps(
  provider: ChannelProvider,
  kind: "image" | "video" | "audio" | "document",
): boolean {
  void kind;
  return true;
}

function mimePadraoDoKind(kind: "image" | "video" | "audio" | "document"): string {
  if (kind === "image") return "image/jpeg";
  if (kind === "video") return "video/mp4";
  if (kind === "audio") return "audio/ogg";
  return "application/pdf";
}

export function campanhaQrExigeConversaExistente(provider: ChannelProvider): boolean {
  return capabilitiesOf(provider).banRisk;
}

export async function enviarWhatsappDaCampanha(
  _db: SupabaseClient,
  pedido: PedidoDeEnvioWhatsappCampanha,
): Promise<ResultadoEnvioWhatsappCampanha> {
  const caps = capabilitiesOf(pedido.provider);
  if (caps.banRisk && !pedido.somenteConversaExistente) {
    return { ok: false, reason: "qr_nao_dispara_campanha", via: "real" };
  }
  const adapter = getAdapter(pedido.provider);
  if (!adapter.isConfigured()) {
    return { ok: false, reason: "provider_indisponivel", via: "real" };
  }

  if (caps.requiresTemplates) {
    if (!pedido.templateName) {
      return { ok: false, reason: "template_oficial_obrigatorio", via: "real" };
    }
    const valores = pedido.templateValues ?? {};
    const idioma = pedido.templateLanguage ?? "pt_BR";
    const destino = pedido.to.replace(/\D/g, "");
    try {
      if (adapter.sendTemplate) {
        const enviado = await adapter.sendTemplate({
          organizationId: pedido.organizationId,
          sessionRef: pedido.sessionRef,
          to: destino,
          name: pedido.templateName,
          language: idioma,
          values: valores,
        });
        return { ok: true, via: "real", externalId: enviado.externalId };
      }
      // Adapter sem sendTemplate: o espelho local monta o contrato e a Graph envia.
      const externalId = await sendTemplateForSession(_db, {
        organizationId: pedido.organizationId,
        to: destino,
        name: pedido.templateName,
        language: idioma,
        values: valores,
      });
      return { ok: true, via: "real", externalId };
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : "send_failed",
        via: "real",
      };
    }
  }

  const kind: OutboundKind = pedido.media ? pedido.media.kind : "text";
  const destino =
    adapter.resolveRecipient({
      isGroup: false,
      groupChatId: null,
      phoneNumber: pedido.to,
      waIdentity: pedido.waIdentity,
      waLid: pedido.waLid,
    }) ?? pedido.to.replace(/\D/g, "");
  try {
    const r = await adapter.send({
      organizationId: pedido.organizationId,
      sessionRef: pedido.sessionRef,
      to: destino,
      kind,
      body: pedido.body,
      media: pedido.media
        ? {
            url: pedido.media.url,
            mime: pedido.media.mime || mimePadraoDoKind(pedido.media.kind),
            filename: pedido.media.filename,
            caption: pedido.media.kind === "audio" ? null : pedido.body,
          }
        : undefined,
    });
    return { ok: true, via: "real", externalId: r.externalId };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "send_failed",
      via: "real",
    };
  }
}
