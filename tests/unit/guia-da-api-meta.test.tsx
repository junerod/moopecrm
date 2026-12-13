import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { GuiaDaApiMeta } from "@/components/connections/GuiaDaApiMeta";

describe("guia da API da Meta", () => {
  it("guarda a comparação fechada e não promete cobertura total nem risco zero", () => {
    render(<GuiaDaApiMeta />);

    const guia = screen.getByTestId("guia-da-api-meta");
    expect(guia.tagName).toBe("DETAILS");
    expect(guia).not.toHaveAttribute("open");
    expect(guia).toHaveTextContent("Não é essa API");
    expect(guia).toHaveTextContent("O que não é 100%");
    expect(guia).toHaveTextContent("24 horas");
    expect(guia.textContent).not.toMatch(/sem risco/i);
    expect(screen.getByText("O que muda entre os caminhos")).toBeInTheDocument();
  });
});
