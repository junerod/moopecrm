import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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
