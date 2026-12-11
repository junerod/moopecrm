import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FichaDoCliente } from "@/components/contacts/FichaDoCliente";
import type { Contact } from "@/lib/types/contacts";

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: vi.fn().mockResolvedValue({ data: { itens: [] } }),
    put: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

const contato = {
  id: "c1",
  organization_id: "o1",
  name: null,
  display_name: "Ana",
  email: null,
  email_normalized: null,
  phone_number: null,
  cpf_hash: null,
  birthdate: null,
  is_blocked: false,
  blocked_reason: null,
  is_anonymized: false,
  anonymized_at: null,
  is_merged_into: null,
  merged_at: null,
  consent: {},
  tags: [],
  source: "manual",
  source_metadata: {},
  created_at: "2026-12-11T00:00:00.000Z",
  updated_at: "2026-12-11T00:00:00.000Z",
  last_activity_at: null,
} satisfies Contact;

describe("wizard da ficha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("abre sem campo obrigatório e diz que a proposta não sai sozinha", async () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <FichaDoCliente
          contact={contato}
          podeEditar
          podeExcluir={false}
          onExcluir={() => undefined}
          onVerHistorico={() => undefined}
        />
      </QueryClientProvider>,
    );
    expect(await screen.findByTestId("ficha-wizard")).toHaveTextContent("Nada aqui é obrigatório");
    expect(screen.getByTestId("ficha-qualificado")).toHaveTextContent("Ainda não qualificado");
    expect(screen.getByRole("button", { name: "Pular" })).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByTestId("ficha-wizard")).toBeTruthy();
    });
  });
});
