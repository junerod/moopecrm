/**
 * POST /api/v1/ai/knowledge/sources/upload — o que a rota responde quando o
 * banco recusa o INSERT. O índice antigo (uma policy por agente) devolvia
 * 23505 e a UI mostrava 500 "Erro ao registrar fonte de conhecimento."
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AuthUser } from "@/lib/auth/types";

vi.mock("@/lib/auth/require-role", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({
  loadAuthUser: vi.fn(),
  resolveActiveOrg: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/ai/rag/ingest/policy", () => ({
  DocumentExtractError: class DocumentExtractError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  },
  extrairPoliticaDoBuffer: vi.fn(),
}));
vi.mock("@/lib/ai/knowledge/enriquecer", () => ({
  enriquecerDocumento: vi.fn(),
}));
vi.mock("@/lib/ai/knowledge/storage/resolver", () => ({
  storagePadrao: vi.fn(),
}));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));

import { extrairPoliticaDoBuffer } from "@/lib/ai/rag/ingest/policy";
import { enriquecerDocumento } from "@/lib/ai/knowledge/enriquecer";
import { storagePadrao } from "@/lib/ai/knowledge/storage/resolver";

const ORG_ID = "22222222-2222-4222-8222-222222222222";
const AGENT_ID = "11111111-1111-4111-8111-111111111111";

function sessaoOk(): void {
  const user = { id: "user-1", email: "u@example.com" } as unknown as AuthUser;
  vi.mocked(requireRole).mockResolvedValue({
    ok: true,
    user,
    org: { orgId: ORG_ID, name: "Org", role: "manager" },
  });
}

function dublarCaminhoFeliz(erroDoInsert: { code?: string; message: string } | null) {
  const cadeiaDeLeitura = {
    select: () => cadeiaDeLeitura,
    eq: () => cadeiaDeLeitura,
    maybeSingle: async () => ({ data: { id: AGENT_ID }, error: null }),
  };
  vi.mocked(createClient).mockResolvedValue({
    from: () => cadeiaDeLeitura,
  } as unknown as Awaited<ReturnType<typeof createClient>>);

  vi.mocked(createAdminClient).mockReturnValue({
    from: (tabela: string) => ({
      insert: () => {
        if (tabela === "ai_knowledge_sources") {
          return Promise.resolve({
            error: erroDoInsert,
          });
        }
        return Promise.resolve({ error: null });
      },
    }),
    rpc: async () => ({ error: null }),
  } as unknown as ReturnType<typeof createAdminClient>);

  vi.mocked(extrairPoliticaDoBuffer).mockResolvedValue({
    chunkCount: 1,
    pageCount: 1,
    charCount: 40,
    chunks: [{ content: "frota" }],
    extractedText: "frota de veiculos",
    pages: [{ texto: "frota de veiculos" }],
    extractor: "pdf-fluxo",
    warnings: [],
    ocrUsed: false,
  });

  vi.mocked(enriquecerDocumento).mockResolvedValue({
    pages: [{ texto: "frota de veiculos" }],
    extractedText: "frota de veiculos",
    visual_pages: [],
    derived_chunks: [],
    derived: {},
    normalized_text: "frota de veiculos",
    processing: { extract_status: "ready", pages_vision: 0 },
  } as unknown as Awaited<ReturnType<typeof enriquecerDocumento>>);

  vi.mocked(storagePadrao).mockReturnValue({
    provider: "r2",
    put: async () => undefined,
    delete: async () => undefined,
    get: async () => Buffer.from(""),
  } as unknown as ReturnType<typeof storagePadrao>);
}

function reqUpload(): NextRequest {
  const fd = new FormData();
  fd.set("agent_id", AGENT_ID);
  fd.set("name", "manualveiculos.pdf");
  fd.set(
    "file",
    new File(["%PDF-1.3 fake"], "manualveiculos.pdf", { type: "application/pdf" }),
  );
  return {
    formData: async () => fd,
  } as unknown as NextRequest;
}

beforeEach(() => {
  vi.clearAllMocks();
  sessaoOk();
});

describe("POST /api/v1/ai/knowledge/sources/upload — colisão do índice único", () => {
  it("23505 vira 409 knowledge_source_type_in_use, sem a frase genérica de 500", async () => {
    dublarCaminhoFeliz({
      code: "23505",
      message:
        'duplicate key value violates unique constraint "ai_knowledge_sources_unique_per_agent"',
    });
    const { POST } = await import("@/app/api/v1/ai/knowledge/sources/upload/route");
    const res = await POST(reqUpload());

    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("knowledge_source_type_in_use");
    expect(body.error.message).toMatch(/documento ativo/i);
    expect(body.error.message).not.toContain("unique");
    expect(body.error.message).not.toContain("constraint");
    expect(body.error.message).not.toContain("registrar fonte");
  });

  it("outro erro do banco continua 500", async () => {
    dublarCaminhoFeliz({ code: "08006", message: "connection failure" });
    const erroDoLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const { POST } = await import("@/app/api/v1/ai/knowledge/sources/upload/route");
    const res = await POST(reqUpload());
    erroDoLog.mockRestore();

    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("internal_error");
    expect(body.error.message).toContain("registrar fonte");
  });
});
