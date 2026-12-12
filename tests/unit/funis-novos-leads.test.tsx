import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { FunisClient, type FunilDaLista } from "@/app/app/kanban/_client";

const { mutateEditar } = vi.hoisted(() => ({ mutateEditar: vi.fn() }));

vi.mock("@/hooks/pipelines/usePipelines", () => ({
  useCriarFunil: () => ({ isPending: false, mutate: vi.fn() }),
  useEditarFunil: () => ({ isPending: false, mutate: mutateEditar }),
  useArquivarFunil: () => ({ isPending: false, mutate: vi.fn() }),
  useGravarFunilDeNovosLeads: () => ({ isPending: false, mutate: vi.fn() }),
  useGarantirFunilSuporte: () => ({ isPending: false, mutate: vi.fn() }),
}));

function funil(id: string, name: string, is_default = false): FunilDaLista {
  return { id, name, slug: name.toLowerCase(), description: null, position: 1, is_default };
}

const PADRAO = funil("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "Locatários", true);
const COMERCIAL = funil("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "Comercial");

describe("Funis — novos leads entram em", () => {
  it("um funil só: não pede configuração", () => {
    render(<FunisClient funis={[PADRAO]} podeGerenciar inboundPipelineId={null} />);
    expect(screen.queryByTestId("funil-de-novos-leads")).not.toBeInTheDocument();
    expect(screen.queryByText("Novos contatos")).not.toBeInTheDocument();
  });

  it("vários funis: select sem UUID e texto curto", () => {
    render(
      <FunisClient funis={[PADRAO, COMERCIAL]} podeGerenciar inboundPipelineId={COMERCIAL.id} />,
    );
    expect(screen.getByTestId("funil-de-novos-leads")).toBeInTheDocument();
    expect(screen.getByLabelText("Novos leads entram em")).toBeInTheDocument();
    expect(
      screen.getByText(/Quando uma nova conversa gerar uma oportunidade automaticamente/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("funil-de-novos-leads-select")).not.toHaveTextContent(
      COMERCIAL.id,
    );
    expect(screen.getByRole("option", { name: "Comercial" })).toBeInTheDocument();
    expect(screen.getAllByText("Novos contatos").length).toBeGreaterThan(0);
    expect(screen.getByTestId(`abrir-${COMERCIAL.id}`)).toHaveAttribute(
      "href",
      `/app/pipelines/${COMERCIAL.id}`,
    );
    expect(screen.getByTestId(`colunas-${COMERCIAL.id}`)).toHaveAttribute(
      "href",
      `/app/settings/tenant/pipelines#etapas-${COMERCIAL.id}`,
    );
    expect(screen.getByTestId(`renomear-${COMERCIAL.id}`)).toBeInTheDocument();
    const estrela = screen.getByRole("button", { name: "Marcar Comercial como funil padrão" });
    expect(estrela).toBeEnabled();
    expect(estrela.querySelector("svg")?.getAttribute("class")).toContain("text-black");
    const padrao = screen.getByRole("button", { name: "Locatários é o funil padrão" });
    expect(padrao).toHaveAttribute("aria-pressed", "true");
    expect(padrao.querySelector("svg")?.getAttribute("class")).toContain("text-[#eab308]");
    expect(screen.getByText("Padrão").className).toContain("text-xs");
    expect(screen.getAllByText("Novos contatos")[0]?.className).toContain("text-xs");
    mutateEditar.mockClear();
    fireEvent.click(estrela);
    expect(mutateEditar).toHaveBeenCalledWith(
      { id: COMERCIAL.id, patch: { is_default: true } },
      expect.any(Object),
    );
  });

  it("viewer não configura", () => {
    render(
      <FunisClient funis={[PADRAO, COMERCIAL]} podeGerenciar={false} inboundPipelineId={null} />,
    );
    expect(screen.queryByTestId("funil-de-novos-leads")).not.toBeInTheDocument();
    expect(screen.queryByTestId(`colunas-${COMERCIAL.id}`)).not.toBeInTheDocument();
    expect(screen.getByTestId(`abrir-${COMERCIAL.id}`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Marcar Comercial como funil padrão" })).toBeDisabled();
  });
});
