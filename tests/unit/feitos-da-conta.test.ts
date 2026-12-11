import { describe, expect, it } from "vitest";

import { montarFeitos } from "@/lib/ai/feitos-da-conta";

describe("feitos da conta", () => {
  it("junta recusa do copiloto no mesmo dia e não chama isso de inteligência", () => {
    const feitos = montarFeitos({
      sugestoes: [
        { created_at: "2026-12-10T22:12:00.000Z", status: "ready", model: "recusa-sem-fonte" },
        { created_at: "2026-12-10T18:00:00.000Z", status: "ready", model: "recusa-sem-fonte" },
      ],
      automacoes: [
        {
          id: "a1",
          created_at: "2026-10-27T17:27:00.000Z",
          status: "success",
          nome: "rm:comercial:tag-novo",
          acoes: ["add_tag"],
        },
      ],
      fontes: [
        {
          id: "f1",
          name: "Karen RB — O escritório",
          last_index_status: "failed",
          last_index_error: "A chave de inteligência desta empresa está sem crédito.",
          chunks_count: 0,
          last_indexed_at: "2026-12-10T23:33:00.000Z",
        },
      ],
      chamadas: [],
    });

    const copiloto = feitos.find((f) => f.origem === "copiloto");
    expect(copiloto?.titulo).toMatch(/sem inteligência/);
    expect(copiloto?.detalhe).toMatch(/2 vezes/);
    expect(copiloto?.detalhe).toMatch(/Não saiu no WhatsApp/);

    const auto = feitos.find((f) => f.origem === "automacao");
    expect(auto?.detalhe).toMatch(/não é inteligência/);
    expect(auto?.detalhe).toMatch(/etiqueta/);

    const base = feitos.find((f) => f.origem === "base");
    expect(base?.detalhe).toMatch(/sem crédito/);
    expect(feitos.some((f) => f.origem === "ia")).toBe(false);
  });

  it("uma chamada ao provedor entra como inteligência", () => {
    const feitos = montarFeitos({
      sugestoes: [],
      automacoes: [],
      fontes: [],
      chamadas: [
        {
          id: "c1",
          created_at: "2026-12-10T12:00:00.000Z",
          status: "ok",
          pontoRotulo: "Sugestão do copiloto",
        },
      ],
    });
    expect(feitos).toHaveLength(1);
    expect(feitos[0]?.origem).toBe("ia");
    expect(feitos[0]?.detalhe).toMatch(/execução de IA/);
  });
});
