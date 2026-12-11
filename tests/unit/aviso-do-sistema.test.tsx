import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
  useSonner: () => ({
    toasts: [{ id: 1, title: "Ficha atualizada.", type: "success", description: "Pode seguir." }],
  }),
  toast: { dismiss: vi.fn() },
}));

import { AvisoDoSistema } from "@/components/feedback/AvisoDoSistema";

describe("aviso do sistema", () => {
  it("abre um cartão com a cor do sucesso e o botão de fechar", () => {
    render(<AvisoDoSistema />);
    expect(screen.getByRole("heading", { name: "Pronto" })).toBeTruthy();
    expect(screen.getByText("Ficha atualizada.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Fechar" }).length).toBeGreaterThan(0);
    expect(document.querySelector("[data-sonner-toast]")).toBeTruthy();
  });
});
