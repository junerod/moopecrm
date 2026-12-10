import { describe, expect, it } from "vitest";

import {
  FOLGA_WEBHOOK_MS,
  recenciaDeConversasUmAUm,
  webhookEstaAtrasado,
} from "@/lib/channels/atraso-do-webhook";
import { textoDoAvisoWebhookAtrasado } from "@/lib/assessor/avisar";

const AGORA = Date.parse("2026-12-09T22:30:00.000Z");

describe("webhook atrasado em relação ao aparelho", () => {
  it("conversa 1-a-1 mais nova que o CRM, além da folga, é atraso", () => {
    expect(
      webhookEstaAtrasado({
        aparelhoMs: AGORA - 60_000,
        crmMs: AGORA - FOLGA_WEBHOOK_MS - 60_000,
        agoraMs: AGORA,
      }),
    ).toBe(true);
  });

  it("dois minutos de diferença ainda é o caminho normal", () => {
    expect(
      webhookEstaAtrasado({
        aparelhoMs: AGORA - 30_000,
        crmMs: AGORA - 2 * 60_000,
        agoraMs: AGORA,
      }),
    ).toBe(false);
  });

  it("grupo recente não conta: o CRM não grava grupo de propósito", () => {
    const ms = recenciaDeConversasUmAUm([
      { id: "5511999999999-111@g.us", conversationTimestamp: Math.floor(AGORA / 1000) },
      { id: "5511888888888@c.us", conversationTimestamp: Math.floor((AGORA - 60 * 60_000) / 1000) },
    ]);
    expect(ms).toBe(Math.floor((AGORA - 60 * 60_000) / 1000) * 1000);
  });

  it("o aviso não manda escanear QR", () => {
    const texto = textoDoAvisoWebhookAtrasado({
      organization: "Locadora",
      apelido: "Vendas",
    });
    expect(texto).toMatch(/não estão chegando/);
    expect(texto).toMatch(/Locadora/);
    expect(texto).not.toMatch(/QR/);
  });
});
