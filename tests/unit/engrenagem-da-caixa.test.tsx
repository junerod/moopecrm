/**
 * A engrenagem junta zerar e limpar. A primeira pergunta de zerar não chama a
 * API. O guia da tela abre no capítulo de mensagens, sem perder o filtro.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/inbox",
  useSearchParams: () => new URLSearchParams("filter=mine"),
}));
vi.mock("@/lib/api/client", () => ({
  apiClient: { post: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { apiClient } from "@/lib/api/client";
import { EngrenagemDaCaixa } from "@/components/inbox/EngrenagemDaCaixa";
import { capituloPorId } from "@/lib/manual/conteudo";
import { textoDoBloco } from "@/lib/manual/buscar";

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

function montar() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <EngrenagemDaCaixa />
    </QueryClientProvider>,
  );
}

describe("engrenagem da caixa", () => {
  it("abre zerar, limpar, a distribuição e o guia sem chamar a API", async () => {
    const user = userEvent.setup();
    montar();
    await user.click(screen.getByTestId("engrenagem-da-caixa"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Cuidados da caixa");
    expect(screen.getByTestId("encerrar-fila")).toBeInTheDocument();
    expect(screen.getByTestId("limpar-caixa")).toBeInTheDocument();
    expect(screen.getByText(/a IA está atendendo/)).toBeInTheDocument();
    expect(screen.getByTestId("engrenagem-distribuicao")).toHaveAttribute(
      "href",
      "/app/settings/atendimento",
    );
    expect(screen.getByTestId("engrenagem-ajuda")).toHaveAttribute(
      "href",
      "/app/inbox?filter=mine&ajuda=mensagens",
    );
    expect(apiClient.post).not.toHaveBeenCalled();
    await user.click(screen.getByTestId("fechar-painel"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("zerar só explica na primeira pergunta", async () => {
    const user = userEvent.setup();
    montar();
    await user.click(screen.getByTestId("engrenagem-da-caixa"));
    await user.click(screen.getByTestId("encerrar-fila"));
    expect(screen.getByText("Zerar a fila?")).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("o guia da tela conta as duas saídas e a palavra LIMPAR", () => {
    const cap = capituloPorId("mensagens");
    const texto = cap?.blocos.map(textoDoBloco).join("\n") ?? "";
    expect(texto).toMatch(/Cuidados da caixa/);
    expect(texto).toMatch(/LIMPAR/);
    expect(texto).toMatch(/Fechadas/);
    expect(texto).toMatch(/Contatos e cards do funil ficam/);
    expect(texto).toMatch(/ZERAR/);
  });
});
