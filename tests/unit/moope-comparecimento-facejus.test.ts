import { describe, expect, it } from "vitest";

import { fraseDoComparecimento } from "@/lib/moope/comparecimento-facejus";

describe("comparecimento que o Facejus manda ao CRM", () => {
  it("compareceu vira a linha de agendamento realizado, com o horário", () => {
    expect(fraseDoComparecimento({
      outcome: "compareceu",
      starts_at: "2026-12-14 09:20:00",
    })).toEqual({
      type: "appointment_completed",
      reason: "Consulta de 14/12/2026 09:20: o cliente compareceu.",
    });
  });

  it("não compareceu é falta, não consulta realizada", () => {
    expect(fraseDoComparecimento({
      outcome: "nao_compareceu",
      starts_at: "2026-12-14T09:45:00",
    })?.type).toBe("appointment_no_show");
  });

  it("desfazer o registro também fica na timeline", () => {
    expect(fraseDoComparecimento({ outcome: "desfeito" })?.reason).toBe(
      "Consulta: o comparecimento foi desfeito.",
    );
  });

  it("desfecho desconhecido não inventa linha", () => {
    expect(fraseDoComparecimento({ outcome: "realizado" })).toBeNull();
  });
});
