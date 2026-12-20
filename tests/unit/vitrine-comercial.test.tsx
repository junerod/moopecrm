import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SuiteComercial } from "@/components/comercial/SuiteComercial";
import { VitrineMoopePublica } from "@/components/comercial/VitrineMoopePublica";

describe("vitrine pública da Moope", () => {
  it("mostra os formatos reais e o que a ligação não faz", () => {
    render(<VitrineMoopePublica />);
    const pagina = screen.getByTestId("vitrine-comercial").textContent ?? "";
    expect(pagina).toMatch(/O WhatsApp fala o que a frota já sabe/);
    expect(pagina).toMatch(/Menu pronto/);
    expect(pagina).toMatch(/Pergunta livre/);
    expect(pagina).toMatch(/Somente leitura/);
    expect(pagina).toMatch(/Não abre o WhatsApp/);
    expect(pagina).toMatch(/Não acorda o assistente/);
    expect(pagina).toMatch(/Esta chamada não envia mensagem/);
    expect(pagina).toMatch(/Não cria usuário/);
    expect(screen.getByTestId("comercial-nao-faz").textContent).toMatch(/Não dá baixa/);
  });
});

describe("página comercial da suíte", () => {
  it("vende o sistema inteiro e mantém a vitrine da Moope", () => {
    render(
      <SuiteComercial
        marca={{ nome: "Operação", logoUrl: null }}
        whatsapp="https://wa.me/5561992089343"
        email="comercial@moope.com.br"
        telefone="+55 61 99208-9343"
      />,
    );
    const pagina = screen.getByTestId("suite-comercial").textContent ?? "";
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Cliente novo no WhatsApp/);
    expect(pagina).toMatch(/Meu Assessor/);
    expect(pagina).toMatch(/Clínica médica/);
    expect(pagina).toMatch(/Personalizado/);
    expect(pagina).toMatch(/Instagram/);
    expect(pagina).toMatch(/API da Meta/);
    expect(pagina).toMatch(/Qual post gerou conversa/);
    expect(pagina).toMatch(/Comentário vira conversa/);
    expect(pagina).toMatch(/Ficha do cliente/);
    expect(pagina).toMatch(/A proposta não sai sozinha/);
    expect(pagina).toMatch(/Nada é obrigatório/);
    expect(pagina).toMatch(/Catálogo da casa/);
    expect(pagina).toMatch(/sob consulta/);
    expect(pagina).toMatch(/Baixar o material de comparação/);
    expect(pagina).toMatch(/Abrir o checklist dos agentes da Absoluta/);
    expect(screen.getByTestId("comercial-checklist-absoluta").getAttribute("href")).toBe(
      "/analise-agentes-absoluta.html",
    );
    expect(pagina).not.toMatch(/Squad/);
    expect(pagina).not.toMatch(/R\$/);
    expect(pagina).not.toMatch(/sem risco/i);
    expect(pagina).toMatch(/FaceJus/);
    expect(pagina).toMatch(/sem cadastro aberto/);
    expect(pagina).toMatch(/O WhatsApp fala o que a frota já sabe/);
    expect(screen.getAllByRole("link", { name: "Falar no WhatsApp" }).length).toBeGreaterThan(0);
  });
});
