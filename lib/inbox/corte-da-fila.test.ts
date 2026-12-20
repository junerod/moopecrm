import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { listConversationsHandler } from "@/app/api/v1/conversations/_handler";
import {
  corteDaFila,
  entrouAntesDoCorte,
  inicioDoDiaNaFila,
  lerDiaDaFila,
  rotuloDoDiaDaFila,
} from "@/lib/inbox/corte-da-fila";

const RAIZ = join(__dirname, "..", "..");

describe("dia em que a fila começa", () => {
  it("1/11/2027 começa à meia-noite de Brasília", () => {
    expect(inicioDoDiaNaFila("2027-11-01")).toBe("2027-11-01T03:00:00.000Z");
    expect(rotuloDoDiaDaFila("2027-11-01")).toBe("01/11/2027");
  });

  it("recusa dia que não existe e formato brasileiro", () => {
    expect(lerDiaDaFila({ fila_desde: "2027-02-31" })).toBeNull();
    expect(lerDiaDaFila({ fila_desde: "01/11/2027" })).toBeNull();
    expect(lerDiaDaFila({ fila_desde: "" })).toBeNull();
    expect(lerDiaDaFila(null)).toBeNull();
    expect(lerDiaDaFila({})).toBeNull();
  });

  it("entrada anterior some; a do próprio instante fica", () => {
    const corte = inicioDoDiaNaFila("2027-11-01");
    expect(entrouAntesDoCorte("2027-10-31T23:59:00.000Z", corte)).toBe(true);
    expect(entrouAntesDoCorte("2027-11-01T03:00:00.000Z", corte)).toBe(false);
    expect(entrouAntesDoCorte("não-é-data", corte)).toBe(false);
  });

  it("settings sem a chave não corta", async () => {
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { settings: { routing: {} } }, error: null }),
          }),
        }),
      }),
    };
    expect(await corteDaFila(supabase as never, "org")).toEqual({ dia: null, desde: null });
  });
});

describe("a fila de verdade usa o corte", () => {
  const sitios = [
    "lib/routing/queue.ts",
    "app/api/v1/conversations/_handler.ts",
    "app/api/v1/conversations/counts/route.ts",
    "lib/routing/worker.ts",
  ];

  it.each(sitios)("%s lê o dia da fila", (caminho) => {
    const src = readFileSync(join(RAIZ, caminho), "utf8");
    expect(src).toMatch(/corteDaFila|lerDiaDaFila/);
  });

  it("o rodízio não entrega conversa anterior ao dia, e o handler só corta a fila", async () => {
    const worker = readFileSync(join(RAIZ, "lib/routing/worker.ts"), "utf8");
    expect(worker).toContain("skipped_antes_do_corte");
    expect(worker).toContain("entrouAntesDoCorte");

    const chamadas: { tabela: string; metodo: string; args: unknown[] }[] = [];
    function cadeia(tabela: string) {
      const proxy: unknown = new Proxy(
        {},
        {
          get(_t, prop) {
            if (prop === "then") {
              return (ok: (v: unknown) => unknown) =>
                ok(
                  tabela === "organizations"
                    ? { data: { settings: { fila_desde: "2027-11-01" } }, error: null }
                    : { data: [], error: null },
                );
            }
            return (...args: unknown[]) => {
              chamadas.push({ tabela, metodo: String(prop), args });
              return proxy;
            };
          },
        },
      );
      return proxy;
    }
    const client = { from: (tabela: string) => cadeia(tabela) };
    const ctx = {
      organization_id: "org-1",
      requestId: "req",
      actor: { type: "user" as const, id: "user-1" },
    };

    await listConversationsHandler(client as never, ctx as never, {
      limit: 20,
      assigned_to: "unassigned",
    } as never);
    expect(
      chamadas.some(
        (c) =>
          c.tabela === "conversations" &&
          c.metodo === "gte" &&
          c.args[0] === "created_at" &&
          c.args[1] === "2027-11-01T03:00:00.000Z",
      ),
    ).toBe(true);

    chamadas.length = 0;
    await listConversationsHandler(client as never, ctx as never, {
      limit: 20,
      assigned_to: "me",
    } as never);
    expect(chamadas.some((c) => c.tabela === "organizations")).toBe(false);
    expect(chamadas.some((c) => c.metodo === "gte")).toBe(false);
  });
});
