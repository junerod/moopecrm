import { describe, expect, it } from "vitest";

import { diasEntre, eixosDeSaude, mediana, type EntradaDaSaude } from "@/lib/supervisao/saude-do-funil";

const BASE: EntradaDaSaude = {
  primeira_resposta_media_s: 120,
  fila: 10,
  fila_parada: 0,
  demandas_abertas: 8,
  sem_proxima_acao: 0,
  ganhos: 3,
  perdidos: 1,
  conversao: 0.75,
  enviados: 20,
  opt_outs: 0,
  respostas: 4,
  atrasadas: 0,
};

describe("saúde do funil", () => {
  it("eixo sem denominador não aparece — nota inventada é pior que vazio", () => {
    const eixos = eixosDeSaude({
      ...BASE,
      primeira_resposta_media_s: null,
      fila: 0,
      demandas_abertas: 0,
      ganhos: 0,
      perdidos: 0,
      conversao: null,
      enviados: 0,
    });
    expect(eixos).toEqual([]);
  });

  it("pedido de saída derruba campanha mesmo com resposta alta", () => {
    const sadia = eixosDeSaude(BASE).find((e) => e.eixo === "Campanha");
    const danosa = eixosDeSaude({ ...BASE, opt_outs: 20, respostas: 20 }).find(
      (e) => e.eixo === "Campanha",
    );
    expect(sadia?.nota).toBe(100);
    expect(danosa?.nota).toBe(0);
    expect(danosa?.leitura).toContain("20 pedidos para parar");
  });

  it("fila parada e passo em aberto baixam a nota, e a leitura mostra a conta", () => {
    const eixos = eixosDeSaude({
      ...BASE,
      fila: 4,
      fila_parada: 2,
      demandas_abertas: 4,
      sem_proxima_acao: 3,
      atrasadas: 1,
    });
    expect(eixos.find((e) => e.eixo === "Fila")).toMatchObject({
      nota: 50,
      leitura: "2 paradas há mais de 7 dias, de 4 na fila",
    });
    expect(eixos.find((e) => e.eixo === "Próximo passo")?.nota).toBe(25);
    expect(eixos.find((e) => e.eixo === "Prazo")?.nota).toBe(75);
  });

  it("mediana e idade ignoram buraco", () => {
    expect(mediana([1, 100, 3])).toBe(3);
    expect(mediana([1, 3])).toBe(2);
    expect(mediana([])).toBeNull();
    const fim = new Date("2027-11-11T03:00:00.000Z");
    expect(diasEntre("2027-11-01T03:00:00.000Z", fim)).toBe(10);
    expect(diasEntre("não", fim)).toBeNull();
    expect(diasEntre("2027-12-01T03:00:00.000Z", fim)).toBeNull();
  });
});
