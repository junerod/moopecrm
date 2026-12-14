import { beforeEach, describe, expect, it, vi } from "vitest";

const audit = vi.hoisted(() => vi.fn(async () => undefined));
const registrar = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("@/lib/audit", () => ({ audit }));
vi.mock("@/lib/inbox/atividade-de-comando", () => ({
  registrarTrocaDeComando: registrar,
}));

import { calarAutomaticoPeloCelular } from "@/lib/inbox/calar-pelo-celular";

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
