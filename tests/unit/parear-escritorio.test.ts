import { describe, expect, it } from "vitest";

import { destinoComCodigo, voltaDoEscritorio } from "@/lib/moope/parear-escritorio";

describe("volta do escritório", () => {
  it("aceita o callback https e monta o aviso no mesmo endereço", () => {
    const volta = voltaDoEscritorio(
      "https://app.facejus.com.br/api/crm/moope/parear/42",
      "42",
    );
    expect(volta.ok).toBe(true);
    if (!volta.ok) return;
    expect(volta.webhook).toBe("https://app.facejus.com.br/api/crm/moope/webhook/42");
  });

  it("recusa http, outro caminho e escritório trocado", () => {
    expect(voltaDoEscritorio("http://app.facejus.com.br/api/crm/moope/parear/42", "42").ok).toBe(
      false,
    );
    expect(voltaDoEscritorio("https://evil.example/api/crm/moope/webhook/42", "42").ok).toBe(false);
    expect(voltaDoEscritorio("https://app.facejus.com.br/api/crm/moope/parear/42", "7").ok).toBe(
      false,
    );
    expect(
      voltaDoEscritorio("https://user:senha@app.facejus.com.br/api/crm/moope/parear/42", "42").ok,
    ).toBe(false);
  });

  it("o código vai na volta, sem reescrever o host", () => {
    const destino = destinoComCodigo(
      "https://app.facejus.com.br/api/crm/moope/parear/42",
      "abc",
      "def",
    );
    const url = new URL(destino);
    expect(url.origin).toBe("https://app.facejus.com.br");
    expect(url.pathname).toBe("/api/crm/moope/parear/42");
    expect(url.searchParams.get("codigo")).toBe("abc");
    expect(url.searchParams.get("state")).toBe("def");
  });
});
