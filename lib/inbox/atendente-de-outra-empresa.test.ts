import { describe, expect, it } from "vitest";

import {
  conversaDeveCalarRobo,
  conversaPareceAtendenteDeOutraEmpresa,
  mesmaMensagemRepetida,
  pareceAtendenteDeOutraEmpresa,
} from "./atendente-de-outra-empresa";

describe("pareceAtendenteDeOutraEmpresa", () => {
  it("reconhece o cumprimento do robô da outra empresa", () => {
    expect(
      pareceAtendenteDeOutraEmpresa(
        "Olá, é bom falar com você novamente! Sou a assistente virtual da *Claro empresas* no WhatsApp.",
      ),
    ).toBe(true);
  });

  it("reconhece o recado de botão e o de mensagem grande", () => {
    expect(
      pareceAtendenteDeOutraEmpresa(
        "Não entendi sua resposta.\n\nPara continuar, *toque em um dos botões* abaixo.",
      ),
    ).toBe(true);
    expect(
      pareceAtendenteDeOutraEmpresa(
        "A mensagem que você enviou é muito grande.\n\nEscreva em *poucas palavras* a sua resposta, por favor.",
      ),
    ).toBe(true);
  });

  it("não cala cliente de verdade", () => {
    expect(pareceAtendenteDeOutraEmpresa("Oi, quero alugar um carro em Petrópolis")).toBe(false);
    expect(pareceAtendenteDeOutraEmpresa("Vocês usam assistente virtual?")).toBe(false);
    expect(pareceAtendenteDeOutraEmpresa("Não entendi o valor da diária")).toBe(false);
    expect(pareceAtendenteDeOutraEmpresa("")).toBe(false);
  });

  it("a conversa cala se alguma entrada recente for desse robô", () => {
    expect(
      conversaPareceAtendenteDeOutraEmpresa([
        "Quando precisar de atendimento é só me mandar um Oi. Até a próxima.",
        "Sou a assistente virtual da Claro empresas no WhatsApp.",
      ]),
    ).toBe(true);
    expect(conversaPareceAtendenteDeOutraEmpresa(["Tudo bem", "Pode ser o HB20"])).toBe(false);
  });

  it("cala quando a mesma mensagem chega 3 vezes", () => {
    expect(mesmaMensagemRepetida(["Oi", "Oi", "Oi"])).toBe(true);
    expect(mesmaMensagemRepetida(["Oi", "Oi"])).toBe(false);
    expect(mesmaMensagemRepetida(["Oi", "Oi", "Quero o Polo"])).toBe(false);
    expect(conversaDeveCalarRobo(["Oi", "Oi", "Oi"])).toBe(true);
    expect(conversaDeveCalarRobo(["Pode ser o HB20", "Tudo bem"])).toBe(false);
  });
});
