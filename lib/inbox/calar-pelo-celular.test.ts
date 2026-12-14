import { beforeEach, describe, expect, it, vi } from "vitest";

const audit = vi.hoisted(() => vi.fn(async () => undefined));
const registrar = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("@/lib/audit", () => ({ audit }));
vi.mock("@/lib/inbox/atividade-de-comando", () => ({
  registrarTrocaDeComando: registrar,
}));

import {
  calarAutomaticoPeloCelular,
  pausaPeloCelularCabe,
  soltarPausaSeFoiEcoDoCrm,
} from "@/lib/inbox/calar-pelo-celular";

beforeEach(() => {
  audit.mockClear();
  registrar.mockClear();
});

function banco(silencio: string | null) {
  const updates: Array<Record<string, unknown>> = [];
  const supabase = {
    from() {
      return {
        select() {
          return {
            eq() {
              return this;
            },
            maybeSingle: async () => ({ data: { bot_silenced_until: silencio }, error: null }),
          };
        },
        update(patch: Record<string, unknown>) {
          const chain = {
            eq() {
              return chain;
            },
            then(resolve: (v: { error: null }) => unknown) {
              updates.push(patch);
              return Promise.resolve({ error: null }).then(resolve);
            },
          };
          return chain;
        },
      };
    },
  };
  return { supabase, updates };
}

const entrada = {
  organizationId: "org-1",
  conversationId: "conversa-1",
  contactId: "contato-1",
  requestId: "req-1",
};

describe("calarAutomaticoPeloCelular", () => {
  it("grava silêncio durável quando o automático ainda fala", async () => {
    const { supabase, updates } = banco(null);
    const r = await calarAutomaticoPeloCelular({ ...entrada, supabase: supabase as never });
    expect(r.calou).toBe(true);
    expect(updates).toEqual([
      {
        bot_silenced_until: "infinity",
        last_handoff_reason: "Pausou o automático ao escrever pelo celular",
      },
    ]);
    expect(audit).toHaveBeenCalledOnce();
    expect(registrar).toHaveBeenCalledOnce();
  });

  it("a segunda mensagem do celular não grava a pausa de novo", async () => {
    const { supabase, updates } = banco("infinity");
    const r = await calarAutomaticoPeloCelular({ ...entrada, supabase: supabase as never });
    expect(r.calou).toBe(false);
    expect(updates).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
    expect(registrar).not.toHaveBeenCalled();
  });
});

describe("pausaPeloCelularCabe", () => {
  it("o envio do CRM (source api) não cala", () => {
    expect(pausaPeloCelularCabe({ source: "api", ecoDoCrm: false, consultaFalhou: false })).toBe(false);
  });

  it("o mesmo texto de um envio nosso não cala, mesmo vindo marcado como celular", () => {
    expect(pausaPeloCelularCabe({ source: "app", ecoDoCrm: true, consultaFalhou: false })).toBe(false);
  });

  it("frase do celular que o CRM não mandou cala", () => {
    expect(pausaPeloCelularCabe({ source: "app", ecoDoCrm: false, consultaFalhou: false })).toBe(true);
  });

  it("sem source e com a consulta caída, não cala no chute", () => {
    expect(pausaPeloCelularCabe({ source: null, ecoDoCrm: false, consultaFalhou: true })).toBe(false);
  });
});

describe("soltarPausaSeFoiEcoDoCrm", () => {
  it("solta quando a pausa do celular repetiu o texto do automático", async () => {
    const updates: Array<Record<string, unknown>> = [];
    const supabase = {
      from(tabela: string) {
        return {
          select() {
            return {
              eq() {
                return this;
              },
              limit() {
                return this;
              },
              order() {
                return this;
              },
              maybeSingle: async () =>
                tabela === "conversations"
                  ? {
                      data: {
                        bot_silenced_until: "infinity",
                        last_handoff_reason: "Pausou o automático ao escrever pelo celular",
                      },
                      error: null,
                    }
                  : { data: null, error: null },
              then(resolve: (v: { data: unknown; error: null }) => unknown) {
                const data =
                  tabela === "messages"
                    ? [
                        { sent_via: "ai", body: "A diária da Saveiro é R$ 319,00.", created_at: "2026-12-14T13:57:00.000Z" },
                        {
                          sent_via: "external_device",
                          body: "A diária da Saveiro é R$ 319,00.",
                          created_at: "2026-12-14T13:57:02.000Z",
                        },
                      ]
                    : [];
                return Promise.resolve({ data, error: null }).then(resolve);
              },
            };
          },
          update(patch: Record<string, unknown>) {
            const chain = {
              eq() {
                return chain;
              },
              then(resolve: (v: { error: null }) => unknown) {
                updates.push(patch);
                return Promise.resolve({ error: null }).then(resolve);
              },
            };
            return chain;
          },
        };
      },
    };
    const soltou = await soltarPausaSeFoiEcoDoCrm(supabase as never, "org-1", "conversa-1");
    expect(soltou).toBe(true);
    expect(updates).toEqual([{ bot_silenced_until: null, last_handoff_reason: null }]);
  });

  it("uma frase que o CRM não mandou continua calada", async () => {
    const supabase = {
      from(tabela: string) {
        return {
          select() {
            return {
              eq() {
                return this;
              },
              limit() {
                return this;
              },
              order() {
                return this;
              },
              maybeSingle: async () => ({
                data: {
                  bot_silenced_until: "infinity",
                  last_handoff_reason: "Pausou o automático ao escrever pelo celular",
                },
                error: null,
              }),
              then(resolve: (v: { data: unknown; error: null }) => unknown) {
                const data =
                  tabela === "messages"
                    ? [
                        { sent_via: "ai", body: "A diária é R$ 319,00.", created_at: "2026-12-14T13:57:00.000Z" },
                        {
                          sent_via: "external_device",
                          body: "Preciso da nota fiscal do contrato.",
                          created_at: "2026-12-14T14:10:00.000Z",
                        },
                      ]
                    : [];
                return Promise.resolve({ data, error: null }).then(resolve);
              },
            };
          },
          update() {
            throw new Error("não podia soltar");
          },
        };
      },
    };
    const soltou = await soltarPausaSeFoiEcoDoCrm(supabase as never, "org-1", "conversa-1");
    expect(soltou).toBe(false);
  });
});
