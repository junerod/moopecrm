import { describe, expect, it, vi } from "vitest";

import { consultarCep } from "./cep";
import {
  camposEmAberto,
  cepCompleto,
  enderecosSchema,
  lerSugestaoDeCep,
  montarProposta,
  perguntaDoQueFalta,
  soDigitosCep,
} from "./ficha";

describe("ficha do cliente", () => {
  it("aceita endereço vazio e recusa papel repetido", () => {
    expect(enderecosSchema.parse({ itens: [] }).itens).toEqual([]);
    expect(enderecosSchema.safeParse({ itens: [{ papel: "residencial" }, { papel: "residencial" }] }).success).toBe(
      false,
    );
  });

  it("cobrança igual ao residencial não exige rua própria", () => {
    const parsed = enderecosSchema.parse({
      itens: [{ papel: "cobranca", mesmo_que: "residencial" }],
    });
    expect(parsed.itens[0]?.mesmo_que).toBe("residencial");
  });

  it("CEP sugere rua e deixa número de fora", () => {
    expect(soDigitosCep("01310-100")).toBe("01310100");
    expect(cepCompleto("01310100")).toBe(true);
    const s = lerSugestaoDeCep(
      { logradouro: "Avenida Paulista", bairro: "Bela Vista", localidade: "São Paulo", uf: "SP" },
      "01310100",
    );
    expect(s).toEqual({
      cep: "01310100",
      logradouro: "Avenida Paulista",
      bairro: "Bela Vista",
      cidade: "São Paulo",
      uf: "SP",
    });
    expect(s && "numero" in s).toBe(false);
    expect(lerSugestaoDeCep({ erro: true }, "00000000")).toBeNull();
  });

  it("preenche o que a ficha tem e deixa o resto para a pessoa", () => {
    const corpo = montarProposta(
      "Olá {{nome}}, entrega em {{endereco_entrega}}. CPF {{cpf}}.",
      { nome: "Maria" },
      [{ papel: "entrega", mesmo_que: "residencial" }, { papel: "residencial", logradouro: "Rua A", numero: "10" }],
    );
    expect(corpo).toBe("Olá Maria, entrega em Rua A, 10. CPF {{cpf}}.");
    expect(camposEmAberto(corpo)).toEqual(["cpf"]);
    expect(perguntaDoQueFalta(["cpf"])).toBe("Pode me passar o CPF?");
  });

  it("a consulta de CEP cala quando a rede falha", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("rede")));
    await expect(consultarCep("01310100")).resolves.toBeNull();
    vi.unstubAllGlobals();
  });
});
