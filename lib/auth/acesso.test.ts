import { describe, expect, it } from "vitest";

import {
  moduloDoHref,
  nivelEfetivo,
  niveisDoPreset,
  podeOperarModulo,
  podeVerModulo,
  type RetratoDeAcesso,
} from "./acesso";

const base: RetratoDeAcesso = {
  personalizado: false,
  responsavel: false,
  funilEscopo: "todos",
  niveis: {},
  modulosDaEmpresa: {},
  funis: [],
};

describe("acesso por módulo", () => {
  it("sem personalização o papel continua decidindo", () => {
    expect(nivelEfetivo(base, "campanhas", { role: "agent" })).toBe("papel");
    expect(podeVerModulo(base, "campanhas", { role: "agent", minRole: "agent" })).toBe(true);
    expect(podeVerModulo(base, "assistentes", { role: "agent", minRole: "manager" })).toBe(false);
  });

  it("o responsável opera o que a empresa tem, mesmo personalizado", () => {
    const retrato: RetratoDeAcesso = {
      ...base,
      personalizado: true,
      responsavel: true,
      niveis: { campanhas: "nenhum" },
    };
    expect(nivelEfetivo(retrato, "campanhas")).toBe("papel");
    expect(podeOperarModulo(retrato, "campanhas")).toBe(true);
  });

  it("módulo desligado na empresa some para todo mundo, menos a plataforma", () => {
    const retrato: RetratoDeAcesso = { ...base, modulosDaEmpresa: { campanhas: false } };
    expect(podeVerModulo(retrato, "campanhas", { role: "admin", minRole: "agent" })).toBe(false);
    expect(podeVerModulo(retrato, "campanhas", { platformAdmin: true })).toBe(true);
  });

  it("só campanhas esconde o funil e deixa a campanha operar", () => {
    const niveis = niveisDoPreset("campanhas");
    expect(niveis?.funis).toBe("nenhum");
    expect(niveis?.campanhas).toBe("opera");
    const retrato: RetratoDeAcesso = { ...base, personalizado: true, niveis: niveis ?? {} };
    expect(podeVerModulo(retrato, "funis", { role: "agent", minRole: "viewer" })).toBe(false);
    expect(podeVerModulo(retrato, "campanhas", { role: "viewer", minRole: "agent" })).toBe(true);
    expect(podeOperarModulo(retrato, "campanhas")).toBe(true);
    expect(podeOperarModulo(retrato, "funis")).toBe(false);
  });

  it("consulta abre a tela e não deixa operar", () => {
    const retrato: RetratoDeAcesso = {
      ...base,
      personalizado: true,
      niveis: { assistentes: "consulta" },
    };
    expect(podeVerModulo(retrato, "assistentes", { role: "agent", minRole: "manager" })).toBe(true);
    expect(podeOperarModulo(retrato, "assistentes")).toBe(false);
  });

  it("cada tela cai no módulo certo", () => {
    expect(moduloDoHref("/app/inbox")).toBe("atendimento");
    expect(moduloDoHref("/app/pipelines/abc")).toBe("funis");
    expect(moduloDoHref("/app/ai/agents/1")).toBe("assistentes");
    expect(moduloDoHref("/app/ai/followups")).toBe("bots");
    expect(moduloDoHref("/app/settings/security")).toBeNull();
  });
});
