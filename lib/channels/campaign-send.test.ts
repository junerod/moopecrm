import { beforeEach, describe, expect, it, vi } from "vitest";

import { enviarWhatsappDaCampanha } from "@/lib/channels/campaign-send";
import { familiaDaSessao } from "@/lib/campanhas/capabilities";

const { sendTemplate, send, sendTemplateForSession } = vi.hoisted(() => ({
  sendTemplate: vi.fn(),
  send: vi.fn(),
  sendTemplateForSession: vi.fn(),
}));

vi.mock("@/lib/channels/index", () => ({
  getAdapter: (provider: string) => ({
    isConfigured: () => true,
    sendTemplate: provider === "zernio" || provider === "twilio" ? sendTemplate : undefined,
    send,
    resolveRecipient: ({ phoneNumber }: { phoneNumber?: string | null }) =>
      (phoneNumber ?? "").replace(/\D/g, ""),
  }),
}));

vi.mock("@/lib/channels/meta/send-template-for-session", () => ({
  sendTemplateForSession: (...args: unknown[]) => sendTemplateForSession(...args),
}));

const db = {} as never;

describe("envio WhatsApp da campanha", () => {
  beforeEach(() => {
    sendTemplate.mockReset();
    send.mockReset();
    sendTemplateForSession.mockReset();
  });

  it("QR com conversa já aberta manda o texto, com pausa do worker", async () => {
    send.mockResolvedValue({ externalId: "eco-1" });
    const r = await enviarWhatsappDaCampanha(db, {
      organizationId: "o1",
      provider: "waha",
      sessionRef: "s1",
      to: "5511999990001",
      body: "Oi de novo",
      somenteConversaExistente: true,
    });
    expect(r).toEqual({ ok: true, via: "real", externalId: "eco-1" });
    expect(send).toHaveBeenCalled();
    expect(sendTemplate).not.toHaveBeenCalled();
  });

  it("QR frio sem fio existente continua recusado", async () => {
    const r = await enviarWhatsappDaCampanha(db, {
      organizationId: "o1",
      provider: "waha",
      sessionRef: "s1",
      to: "5511999990001",
      body: "Oi",
    });
    expect(r).toEqual({ ok: false, reason: "qr_nao_dispara_campanha", via: "real" });
    expect(send).not.toHaveBeenCalled();
    expect(sendTemplate).not.toHaveBeenCalled();
  });

  it("número de parceiro manda o modelo aprovado, não o texto livre", async () => {
    sendTemplate.mockResolvedValue({ externalId: "m1" });
    const r = await enviarWhatsappDaCampanha(db, {
      organizationId: "o1",
      provider: "zernio",
      sessionRef: "acc",
      to: "+55 11 99999-0001",
      body: "texto livre que não pode sair",
      templateName: "promo",
      templateLanguage: "pt_BR",
      templateValues: { "1": "Maria" },
    });
    expect(r).toEqual({ ok: true, via: "real", externalId: "m1" });
    expect(sendTemplate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "promo",
        language: "pt_BR",
        to: "5511999990001",
        values: { "1": "Maria" },
      }),
    );
    expect(send).not.toHaveBeenCalled();
  });

  it("canal oficial sem sendTemplate no adapter usa o espelho", async () => {
    sendTemplateForSession.mockResolvedValue("wamid-1");
    const r = await enviarWhatsappDaCampanha(db, {
      organizationId: "o1",
      provider: "meta_cloud",
      sessionRef: "phone",
      to: "5511999990001",
      body: "Oi",
      templateName: "promo",
      templateLanguage: "pt_BR",
      templateValues: { "1": "Maria" },
    });
    expect(r).toEqual({ ok: true, via: "real", externalId: "wamid-1" });
    expect(sendTemplateForSession).toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("sem nome de modelo o disparo não sai", async () => {
    const r = await enviarWhatsappDaCampanha(db, {
      organizationId: "o1",
      provider: "twilio",
      sessionRef: "from",
      to: "5511999990001",
      body: "Oi",
    });
    expect(r).toEqual({ ok: false, reason: "template_oficial_obrigatorio", via: "real" });
    expect(sendTemplate).not.toHaveBeenCalled();
  });
});

describe("família do número na campanha", () => {
  it("celular, modelo e o resto", () => {
    expect(familiaDaSessao("waha")).toBe("celular");
    expect(familiaDaSessao("meta_cloud")).toBe("modelo");
    expect(familiaDaSessao("zernio")).toBe("modelo");
    expect(familiaDaSessao("twilio")).toBe("modelo");
    expect(familiaDaSessao("instagram")).toBe("outro");
  });
});
