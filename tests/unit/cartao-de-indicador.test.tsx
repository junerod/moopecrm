import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CartaoDeIndicador } from "@/components/indicadores/CartaoDeIndicador";

describe("cartão de indicador", () => {
  it("abre a explicação e oferece Fechar", () => {
    render(
      <CartaoDeIndicador
        rotulo="Espera mais antiga"
        valor="2 meses e 17 dias"
        ajuda="Conversa antiga sem dono."
        tom="rose"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "O que é Espera mais antiga" }));
    expect(screen.getByText("Conversa antiga sem dono.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Fechar" }).length).toBeGreaterThan(0);
  });
});
