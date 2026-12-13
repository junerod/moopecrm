import { describe, expect, it } from "vitest";

import { ehConhecimentoVazio, resumoDoConhecimento } from "./_empresa";
import type { SourceRow } from "@/hooks/ai/useKnowledgeSources";

function fonte(parcial: Partial<SourceRow>): SourceRow {
  return {
    id: "s1",
    agent_id: "a1",
    organization_id: "o1",
    source_type: "policy",
    status: "ready",
    last_index_status: "success",
    last_index_error: null,
    last_indexed_at: null,
    chunks_count: 1,
    is_active: true,
    source_metadata: {},
    created_at: "",
    updated_at: "",
    ...parcial,
  };
}

describe("ehConhecimentoVazio", () => {
  it("vazio quando não há fonte ativa", () => {
    expect(ehConhecimentoVazio([])).toBe(true);
    expect(ehConhecimentoVazio([fonte({ is_active: false })])).toBe(true);
    expect(ehConhecimentoVazio([fonte({ status: "archived" })])).toBe(true);
  });

  it("não pede material quando já existe fonte pronta", () => {
    expect(ehConhecimentoVazio([fonte({})])).toBe(false);
  });
});

describe("resumoDoConhecimento", () => {
  it("separa pronto, leitura e erro", () => {
    const r = resumoDoConhecimento([
      fonte({ id: "a", last_index_status: "success", chunks_count: 2, last_indexed_at: "2026-01-01" }),
      fonte({ id: "b", status: "failed", last_index_status: "failed", chunks_count: 0 }),
      fonte({ id: "c", status: "building", last_index_status: null, chunks_count: 0, last_indexed_at: null }),
    ]);
    expect(r).toEqual({ total: 3, prontos: 1, andando: 1, erros: 1 });
  });
});
