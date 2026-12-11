import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AjudaDaTela } from "@/components/ajuda/AjudaDaTela";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/kanban",
  useSearchParams: () => new URLSearchParams(),
}));

describe("Ajuda da tela", () => {
  it("abre o passo a passo e fecha sem agir", async () => {
    const user = userEvent.setup();
    render(
      <AjudaDaTela
        titulo="Como usar os funis"
        texto="Cada funil é um quadro."
        passos={["Abra o quadro.", "Toque na estrela para marcar o padrão."]}
        capitulo="contatos-e-funis"
      />,
    );
    await user.click(screen.getByRole("button", { name: "Ajuda: Como usar os funis" }));
    expect(screen.getByRole("heading", { name: "Como usar os funis" })).toBeInTheDocument();
    expect(screen.getByText("Toque na estrela para marcar o padrão.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Abrir o passo a passo completo" })).toHaveAttribute(
      "href",
      "/app/kanban?ajuda=contatos-e-funis",
    );
    await user.click(screen.getByTestId("fechar-painel"));
    expect(screen.queryByRole("heading", { name: "Como usar os funis" })).not.toBeInTheDocument();
  });
});
