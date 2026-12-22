import { describe, expect, it } from "vitest";

import { CONCESSOES, concessaoDoHref, ehConcessao, podeAdministrarEquipe, podeGravarAssistente, podeGravarBot, SO_O_ADMIN } from "./concessoes";

describe("concessões delegáveis", () => {
  it("assistente e bot são delegáveis; credencial de IA não é", () => {
    expect(CONCESSOES).toEqual(["ai.agents.manage", "ai.bots.manage", "team.manage"]);
    expect(ehConcessao("ai.agents.manage")).toBe(true);
    expect(ehConcessao("team.manage")).toBe(true);
    expect(ehConcessao("ai.credentials.manage")).toBe(false);
    expect(SO_O_ADMIN.some((item) => item.titulo === "Credenciais de IA")).toBe(true);
    expect(podeAdministrarEquipe("admin", [])).toBe(true);
    expect(podeAdministrarEquipe("agent", [])).toBe(false);
    expect(podeAdministrarEquipe("agent", ["team.manage"])).toBe(true);
  });

  it("o menu de assistentes e de bots abre com a concessão correspondente", () => {
    expect(concessaoDoHref("/app/ai/agents")).toBe("ai.agents.manage");
    expect(concessaoDoHref("/app/ai/followups")).toBe("ai.bots.manage");
    expect(concessaoDoHref("/app/ai/credentials")).toBeNull();
    expect(concessaoDoHref("/app/team")).toBe("team.manage");
    expect(concessaoDoHref("/app/team/invite")).toBe("team.manage");
  });

  it("concessão soma poder e não tira o do papel", () => {
    expect(podeGravarAssistente("admin", [], true)).toBe(true);
    expect(podeGravarAssistente("manager", [], true)).toBe(false);
    expect(podeGravarAssistente("manager", ["ai.agents.manage"], true)).toBe(true);
    expect(podeGravarAssistente("admin", ["ai.agents.manage"], false)).toBe(false);
    expect(podeGravarBot("manager", [], true)).toBe(true);
    expect(podeGravarBot("agent", [], true)).toBe(false);
    expect(podeGravarBot("agent", ["ai.bots.manage"], true)).toBe(true);
  });
});
