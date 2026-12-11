import { describe, expect, it } from "vitest";

import { faixaDaCampanha } from "@/lib/campanhas/faixa";

describe("faixa da lista de campanhas", () => {
  it("separa o que está no ar, o que prepara e o que encerrou", () => {
    expect(faixaDaCampanha("running")).toBe("no_ar");
    expect(faixaDaCampanha("scheduled")).toBe("no_ar");
    expect(faixaDaCampanha("draft")).toBe("preparando");
    expect(faixaDaCampanha("preparing")).toBe("preparando");
    expect(faixaDaCampanha("completed")).toBe("encerradas");
    expect(faixaDaCampanha("cancelled")).toBe("encerradas");
    expect(faixaDaCampanha("failed")).toBe("encerradas");
  });
});
