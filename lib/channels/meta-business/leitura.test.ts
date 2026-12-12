import { describe, expect, it } from "vitest";

import {
  campanhasDoCorpo,
  contasDoCorpo,
  gastoDaConta,
  idsTurbinadosDoCorpo,
  motivoDoNegocio,
  rotuloStatusCampanha,
  rotuloStatusConta,
} from "./leitura";

describe("painel do Meta Business", () => {
  it("converte o gasto da conta, que a Meta manda em centavos", () => {
    expect(gastoDaConta("12345", "BRL")).toBe(123.45);
    expect(gastoDaConta(undefined, "BRL")).toBeNull();
  });

  it("não inventa conta sem id e traduz o status", () => {
    expect(rotuloStatusConta(1)).toBe("Ativa");
    expect(rotuloStatusCampanha("ACTIVE")).toBe("No ar");
    const contas = contasDoCorpo({
      data: [{ name: "sem id" }, { id: "act_1", name: "Moope", currency: "BRL", account_status: 1, amount_spent: "2000" }],
    });
    expect(contas).toEqual([
      { id: "act_1", nome: "Moope", moeda: "BRL", status: "Ativa", gasto: 20 },
    ]);
  });

  it("lê a campanha dos últimos 7 dias e deixa vazio o que a Meta não mandou", () => {
    const lista = campanhasDoCorpo(
      {
        data: [
          {
            id: "c1",
            name: "Captação",
            effective_status: "PAUSED",
            insights: { data: [{ impressions: "10", clicks: "2", spend: "4.5" }] },
          },
        ],
      },
      "Moope",
      "BRL",
    );
    expect(lista[0]).toMatchObject({
      nome: "Captação",
      status: "Pausada",
      verba: 4.5,
      impressoes: 10,
      cliques: 2,
      alcance: null,
    });
  });

  it("marca o post do Instagram que o anúncio usa, e ignora anúncio sem mídia", () => {
    expect(
      idsTurbinadosDoCorpo({
        data: [{ creative: { effective_instagram_media_id: "1789" } }, { creative: {} }, { name: "sem criativo" }],
      }),
    ).toEqual(["1789"]);
  });

  it("sessão vencida não vira falta de permissão", () => {
    expect(motivoDoNegocio(400, "Error validating access token: Session has expired", 190)).toBe(
      "token_expirado",
    );
    expect(motivoDoNegocio(403, "(#200) Requires ads_read permission")).toBe("sem_permissao");
  });
});
