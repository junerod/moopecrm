/**
 * PUBLIC_PATHS decide quem atravessa o proxy sem sessão em toda a aplicação
 * (`proxy.ts`). Sem teste, uma âncora `$` trocada por prefixo, ou uma entrada
 * larga demais, some em silêncio do CI — foi exatamente o bug achado provando
 * a Task 6 (heartbeat do agente bloqueado por faltar aqui).
 */
import { describe, it, expect } from "vitest";

import { isPublicPath } from "@/lib/auth/public-paths";

describe("isPublicPath", () => {
  it("libera o heartbeat do agente do host (bearer, sem cookie)", () => {
    expect(isPublicPath("/api/v1/system/agent")).toBe(true);
  });

  it("a âncora `$` impede que um sub-path passe de carona", () => {
    expect(isPublicPath("/api/v1/system/agent/qualquer")).toBe(false);
  });

  it("não libera a rota de pedido de atualização (exige sessão do dono)", () => {
    expect(isPublicPath("/api/v1/system/update")).toBe(false);
  });

  it("não libera a rota de estado da versão (exige sessão)", () => {
    expect(isPublicPath("/api/v1/system/version")).toBe(false);
  });

  /**
   * Os documentos legais são linkados do checkbox OBRIGATÓRIO da primeira tela
   * do produto (`/onboarding/welcome`). Fora daqui, `proxy.ts` manda o visitante
   * para `/login?next=/legal/terms` — e um aceite de termos que só se lê depois
   * de ter conta é um aceite que ninguém pode conferir antes de aceitar.
   */
  it("libera os documentos legais — o aceite acontece antes de existir conta", () => {
    expect(isPublicPath("/legal/terms")).toBe(true);
    expect(isPublicPath("/legal/privacy")).toBe(true);
  });

  it("libera as portas do conector MOOPE, e só elas", () => {
    expect(isPublicPath("/api/v1/integrations/moope/launch")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/events")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/entrar")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/send")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/reconcile")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/provision")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/channel")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/ia-credencial")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/agenda")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/acoes")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/pulso")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/leads")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/funil")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/funil/quadros")).toBe(true);
    expect(
      isPublicPath(
        "/api/v1/integrations/moope/funil/quadros/8f4b9d4d-e9a2-49ff-8e48-b5001b3fae88/cards/8f4b9d4d-e9a2-49ff-8e48-b5001b3fae88/mover",
      ),
    ).toBe(true);
    expect(isPublicPath("/api/v1/integrations/moope/funil/quadros/nao-e-uuid")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/moope/funil/quadros/8f4b9d4d-e9a2-49ff-8e48-b5001b3fae88/extra")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/facejus/resgatar")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/facejus/parear")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/moope")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/moope/launch/x")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/moope/send/x")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/moope/provision/x")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/moope/agenda/x")).toBe(false);
  });

  it("libera a volta do Instagram Login, e só o callback", () => {
    expect(isPublicPath("/api/v1/channels/direct/oauth/callback")).toBe(true);
    expect(isPublicPath("/api/v1/channels/direct/oauth")).toBe(false);
    expect(isPublicPath("/api/v1/channels/direct/oauth/callback/x")).toBe(false);
    expect(isPublicPath("/api/v1/channels/meta-business/oauth/callback")).toBe(true);
    expect(isPublicPath("/api/v1/channels/meta-business/oauth")).toBe(false);
  });

  it("a cópia do Assessor entra sem sessão, e a tela continua fechada", () => {
    expect(isPublicPath("/api/v1/integrations/assessor/copia")).toBe(true);
    expect(isPublicPath("/api/v1/integrations/assessor")).toBe(false);
    expect(isPublicPath("/api/v1/integrations/assessor/copia/x")).toBe(false);
  });

  it("o PDF da comparação é público e o diretório não", () => {
    expect(isPublicPath("/briefings/squad-para-tatiana.pdf")).toBe(true);
    expect(isPublicPath("/briefings/outro.pdf")).toBe(false);
    expect(isPublicPath("/briefings/squad-para-tatiana.html")).toBe(false);
  });

  it("e só esses dois: /legal não é um portão aberto", () => {
    // Entrada larga aqui é furo de auth em toda a aplicação, não só nesta tela.
    expect(isPublicPath("/legal")).toBe(false);
    expect(isPublicPath("/legal/terms/interno")).toBe(false);
    expect(isPublicPath("/legal/qualquer-outra")).toBe(false);
  });
});
