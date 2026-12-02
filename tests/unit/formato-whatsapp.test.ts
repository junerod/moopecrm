import { describe, expect, it } from "vitest";

import {
  achatarParaLinha,
  aplicarMarcador,
  formatarWhatsapp,
  temFormatacao,
} from "@/lib/messaging/formato-whatsapp";

describe("formatarWhatsapp", () => {
  it("pinta *negrito*, _itálico_, ~tachado~ e `código`", () => {
    expect(formatarWhatsapp("diga *oi*")).toEqual([
      {
        tipo: "paragrafo",
        filhos: [
          { tipo: "texto", valor: "diga " },
          { tipo: "negrito", filhos: [{ tipo: "texto", valor: "oi" }] },
        ],
      },
    ]);
    expect(formatarWhatsapp("_sim_")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "italico", filhos: [{ tipo: "texto", valor: "sim" }] }] },
    ]);
    expect(formatarWhatsapp("~não~")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "tachado", filhos: [{ tipo: "texto", valor: "não" }] }] },
    ]);
    expect(formatarWhatsapp("`codigo`")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "mono", filhos: [{ tipo: "texto", valor: "codigo" }] }] },
    ]);
    expect(formatarWhatsapp("```mono```")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "mono", filhos: [{ tipo: "texto", valor: "mono" }] }] },
    ]);
  });

  it("combina negrito e itálico, como *_os dois_*", () => {
    expect(formatarWhatsapp("*_os dois_*")).toEqual([
      {
        tipo: "paragrafo",
        filhos: [
          {
            tipo: "negrito",
            filhos: [{ tipo: "italico", filhos: [{ tipo: "texto", valor: "os dois" }] }],
          },
        ],
      },
    ]);
  });

  it("não pinta marcador solto, com espaço, no meio da palavra ou atravessando linha", () => {
    // No meio da frase, espaço colado no asterisco não é negrito.
    // No começo da linha, `* ` é item de lista — outra regra do WhatsApp.
    expect(formatarWhatsapp("diga * oi * agora")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "diga * oi * agora" }] },
    ]);
    expect(formatarWhatsapp("*consulta online sem custo*")).toEqual([
      {
        tipo: "paragrafo",
        filhos: [
          { tipo: "negrito", filhos: [{ tipo: "texto", valor: "consulta online sem custo" }] },
        ],
      },
    ]);
    expect(formatarWhatsapp("*oi")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "*oi" }] },
    ]);
    expect(formatarWhatsapp("2*3*4")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "2*3*4" }] },
    ]);
    expect(formatarWhatsapp("preço_final")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "preço_final" }] },
    ]);
    expect(formatarWhatsapp("*linha\noutra*")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "*linha" }] },
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "outra*" }] },
    ]);
  });

  it("pinta entre pontuação: (*oi*)", () => {
    expect(formatarWhatsapp("(*oi*)")).toEqual([
      {
        tipo: "paragrafo",
        filhos: [
          { tipo: "texto", valor: "(" },
          { tipo: "negrito", filhos: [{ tipo: "texto", valor: "oi" }] },
          { tipo: "texto", valor: ")" },
        ],
      },
    ]);
  });

  it("não italiza o _ de uma URL", () => {
    const url = "veja https://exemplo.com/a_b_c fim";
    const bloco = formatarWhatsapp(url)[0];
    expect(bloco).toEqual({ tipo: "paragrafo", filhos: [{ tipo: "texto", valor: url }] });
    expect(temFormatacao(url)).toBe(false);
  });

  it("lista, citação e bloco monoespaçado", () => {
    expect(formatarWhatsapp("* um\n- dois")).toEqual([
      {
        tipo: "lista",
        ordenada: false,
        itens: [
          { marca: "•", filhos: [{ tipo: "texto", valor: "um" }] },
          { marca: "•", filhos: [{ tipo: "texto", valor: "dois" }] },
        ],
      },
    ]);
    expect(formatarWhatsapp("1. *primeiro*")).toEqual([
      {
        tipo: "lista",
        ordenada: true,
        itens: [
          {
            marca: "1.",
            filhos: [{ tipo: "negrito", filhos: [{ tipo: "texto", valor: "primeiro" }] }],
          },
        ],
      },
    ]);
    expect(formatarWhatsapp("> citado")).toEqual([
      { tipo: "citacao", filhos: [{ tipo: "texto", valor: "citado" }] },
    ]);
    expect(formatarWhatsapp("antes\n```\nlinha\n```\ndepois")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "antes" }] },
      { tipo: "mono", valor: "linha" },
      { tipo: "paragrafo", filhos: [{ tipo: "texto", valor: "depois" }] },
    ]);
  });

  it("monoespaçado não pinta o que está dentro", () => {
    expect(formatarWhatsapp("```*nao*```")).toEqual([
      { tipo: "paragrafo", filhos: [{ tipo: "mono", filhos: [{ tipo: "texto", valor: "*nao*" }] }] },
    ]);
  });

  it("temFormatacao só quando há marcador que o celular pintaria", () => {
    expect(temFormatacao("oi")).toBe(false);
    expect(temFormatacao("*oi*")).toBe(true);
    expect(temFormatacao("* item")).toBe(true);
  });
});

describe("achatarParaLinha", () => {
  it("junta as linhas num fluxo só, sem perder o negrito", () => {
    const trechos = achatarParaLinha(formatarWhatsapp("oi\n*tchau*"));
    expect(trechos).toEqual([
      { tipo: "texto", valor: "oi" },
      { tipo: "texto", valor: " " },
      { tipo: "negrito", filhos: [{ tipo: "texto", valor: "tchau" }] },
    ]);
  });
});

describe("aplicarMarcador", () => {
  it("envolve a seleção e o segundo clique desfaz", () => {
    const uma = aplicarMarcador("ola mundo", 4, 9, "*");
    expect(uma).toEqual({ texto: "ola *mundo*", inicio: 5, fim: 10 });
    const duas = aplicarMarcador(uma.texto, uma.inicio, uma.fim, "*");
    expect(duas.texto).toBe("ola mundo");
  });

  it("sem seleção, deixa o cursor entre os marcadores", () => {
    expect(aplicarMarcador("oi", 2, 2, "*")).toEqual({ texto: "oi**", inicio: 3, fim: 3 });
  });

  it("embrulha cada linha — negrito não atravessa quebra no WhatsApp", () => {
    expect(aplicarMarcador("um\ndois", 0, 7, "*").texto).toBe("*um*\n*dois*");
  });

  it("monoespaçado pode abraçar várias linhas de uma vez", () => {
    expect(aplicarMarcador("um\ndois", 0, 7, "```").texto).toBe("```um\ndois```");
  });
});
