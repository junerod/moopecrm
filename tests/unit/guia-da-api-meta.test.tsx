import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { GuiaDaApiMeta } from "@/components/connections/GuiaDaApiMeta";

describe("guia da API da Meta", () => {
  it("separa o QR da API e não promete cobertura total nem risco zero", async () => {
    const ir = vi.fn();
    render(<GuiaDaApiMeta onIr={ir} />);

    const guia = screen.getByTestId("guia-da-api-meta");
    expect(guia).toHaveTextContent("não é essa API");
    expect(guia).toHaveTextContent("O que não é 100%");
    expect(guia).toHaveTextContent("24 horas");
    expect(guia.textContent).not.toMatch(/sem risco/i);

    await userEvent.click(screen.getByRole("button", { name: "Abrir API Oficial" }));
    expect(ir).toHaveBeenCalledWith("oficial");
  });
});
