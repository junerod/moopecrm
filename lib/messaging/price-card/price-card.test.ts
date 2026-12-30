import { describe, expect, it } from "vitest";

import { renderPriceCardPng } from "./render-png";
import {
  formatarTabelaWhatsapp,
  priceCardSchema,
  type PriceCardInput,
} from "./whatsapp-format";

const EXEMPLO: PriceCardInput = {
  title: "Cotação — Retirada 10/01 a 15/01",
  subtitle: "5 diárias • Km livre • Seguro básico incluso",
  rows: [
    {
      item: "Compacto 1.0",
      detail: "Ar-condicionado • 4 portas",
      price: "R$ 139,00/dia",
      highlight: "Mais econômico",
    },
    {
      item: "SUV Automático",
      detail: "Câmbio automático • Porta-malas 430L",
      price: "R$ 249,00/dia",
      highlight: "Mais escolhido",
    },
  ],
  totals: [
    {
      label: "Total estimado (Compacto)",
      value: "R$ 695,00",
      bold: true,
    },
  ],
  footer: "Valores sujeitos à confirmação de disponibilidade.",
};

describe("price-card (WhatsApp estruturado + PNG branded)", () => {
  it("valida schema Zod e formata cartão estruturado nativo sem pipes de Markdown", () => {
    const parsed = priceCardSchema.parse(EXEMPLO);
    const texto = formatarTabelaWhatsapp(parsed);

    expect(texto).toContain("*Cotação — Retirada 10/01 a 15/01*");
    expect(texto).toContain("_5 diárias • Km livre • Seguro básico incluso_");
    expect(texto).toContain("*Compacto 1.0*");
    expect(texto).toContain("R$ 249,00/dia");
    expect(texto).toContain("*Total estimado (Compacto):* *R$ 695,00*");
    expect(texto).not.toContain("| --- |");
  });

  it("renderiza PNG válido em memória com identidade visual da organização", () => {
    const rendered = renderPriceCardPng(EXEMPLO, {
      brandName: "Locadora Modelo",
      accentHex: "#0f766e",
    });

    expect(rendered.mime).toBe("image/png");
    expect(Buffer.isBuffer(rendered.buffer)).toBe(true);
    expect(rendered.buffer.byteLength).toBeGreaterThan(5_000);
    // Assinatura mágica PNG: 89 50 4E 47 0D 0A 1A 0A
    expect(rendered.buffer.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  });

  it("degrada cor de destaque inválida sem lançar erro", () => {
    const rendered = renderPriceCardPng(EXEMPLO, {
      brandName: "Empresa Exemplo",
      accentHex: "cor-invalida",
    });
    expect(rendered.buffer.subarray(0, 4)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    );
  });
});
