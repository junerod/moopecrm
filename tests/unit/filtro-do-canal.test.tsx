import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LegendaDoCanal, textoDaFaceVazia } from "@/components/inbox/LegendaDoCanal";
import { dataCurtaDoPost, filtrarPostsDaGrade } from "@/components/presenca/PresencaClient";
import type { PostDaPresenca } from "@/hooks/channels/usePresenca";

const post = (parcial: Partial<PostDaPresenca>): PostDaPresenca => ({
  id: "p",
  legenda: "oferta",
  tipo: "IMAGE",
  quando: null,
  link: null,
  imagem: null,
  curtidas: 0,
  comentarios: 0,
  conversas: 0,
  turbinado: false,
  ...parcial,
});

describe("filtro da caixa por tipo", () => {
  it("toque em Direct filtra, e o segundo toque volta a todas", () => {
    const escolher = vi.fn();
    const { rerender } = render(
      <LegendaDoCanal
        ativa={null}
        contagem={{ whatsapp: 4, direct: 0, instagram: 1 }}
        onEscolher={escolher}
      />,
    );
    fireEvent.click(screen.getByTestId("filtro-face-direct"));
    expect(escolher).toHaveBeenCalledWith("direct");
    expect(screen.getByTestId("filtro-face-direct")).toHaveTextContent("0");

    rerender(
      <LegendaDoCanal
        ativa="direct"
        contagem={{ whatsapp: 4, direct: 0, instagram: 1 }}
        onEscolher={escolher}
      />,
    );
    expect(screen.getByTestId("filtro-face-direct")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("filtro-face-direct"));
    expect(escolher).toHaveBeenLastCalledWith(null);
    expect(textoDaFaceVazia("direct")).toMatch(/Direct/);
  });
});

describe("filtro dos posts", () => {
  const posts = [
    post({ id: "a", comentarios: 2 }),
    post({ id: "b", conversas: 1 }),
    post({ id: "c" }),
  ];

  it("separa quem tem comentário de quem já está na caixa", () => {
    expect(filtrarPostsDaGrade(posts, "todos")).toHaveLength(3);
    expect(filtrarPostsDaGrade(posts, "comentario").map((p) => p.id)).toEqual(["a"]);
    expect(filtrarPostsDaGrade(posts, "caixa").map((p) => p.id)).toEqual(["b"]);
  });

  it("mostra o dia em Brasília, para a grade ter ordem", () => {
    expect(dataCurtaDoPost("2026-12-13T22:00:51+0000")).toBe("13 dez 2026");
    expect(dataCurtaDoPost(null)).toBe("Sem data");
  });
});
