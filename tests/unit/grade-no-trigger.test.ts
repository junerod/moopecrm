import { describe, expect, it } from "vitest";

import { aplicarGradeNoTrigger, gradeDoTrigger } from "@/lib/ai/agents/validation";

const GATILHO = {
  events: ["message"],
  filters: {
    ignore_groups: true,
    ignore_self: true,
    keyword_regex: null,
    business_hours: null,
  },
  concurrency: "one_per_conversation",
};

describe("grade no gatilho publicado", () => {
  it("sem grade continua sem grade", () => {
    expect(gradeDoTrigger(GATILHO)).toBeNull();
    expect(gradeDoTrigger(null)).toBeNull();
  });

  it("troca só o horário e preserva o resto do gatilho", () => {
    const grade = {
      timezone: "America/Sao_Paulo",
      start: "18:00",
      end: "08:00",
      weekdays: [1, 2, 3, 4, 5],
      feriados: "fechar" as const,
      dias: { "1": { inicio: "18:00", fim: "08:00" } },
    };
    const aplicado = aplicarGradeNoTrigger(GATILHO, grade);
    expect(aplicado.ok).toBe(true);
    if (!aplicado.ok) return;
    expect(aplicado.trigger.filters.ignore_groups).toBe(true);
    expect(aplicado.trigger.filters.business_hours).toMatchObject({
      start: "18:00",
      end: "08:00",
      feriados: "fechar",
    });
    expect(gradeDoTrigger(aplicado.trigger)?.start).toBe("18:00");
  });

  it("desligar a grade grava nulo, não apaga o gatilho", () => {
    const ligado = aplicarGradeNoTrigger(GATILHO, {
      timezone: "America/Sao_Paulo",
      start: "08:00",
      end: "18:00",
      weekdays: [1],
    });
    if (!ligado.ok) throw new Error("grade");
    const desligado = aplicarGradeNoTrigger(ligado.trigger, null);
    expect(desligado.ok).toBe(true);
    if (!desligado.ok) return;
    expect(desligado.trigger.filters.business_hours).toBeNull();
    expect(desligado.trigger.concurrency).toBe("one_per_conversation");
  });
});
