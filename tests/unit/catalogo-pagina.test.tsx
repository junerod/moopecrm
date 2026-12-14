import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CatalogoClient } from "@/app/app/catalogo/_client";

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: vi.fn().mockResolvedValue({ data: { ligado: false, itens: [] } }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("página do catálogo", () => {
  it("com o módulo desligado não mostra formulário de preço", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CatalogoClient podeEditar />
      </QueryClientProvider>,
    );
    expect(await screen.findByTestId("catalogo-desligado")).toHaveTextContent("O catálogo está desligado");
    expect(screen.queryByTestId("catalogo-form")).toBeNull();
  });
});
