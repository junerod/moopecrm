import { describe, expect, it } from "vitest";

import {
  hubDeIaVisivel,
  moduloDoHref,
  nivelEfetivo,
  niveisDaFuncao,
  niveisDoPreset,
  podeAbrirPeloAcesso,
  podeOperarModulo,
  podeOperarNaPratica,
  contatoCabeNoFunil,
  moduloDoResource,
  podeVerFunil,
  podeVerModulo,
  resumoDoAcesso,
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
    expect(moduloDoHref("/app/ai/routers")).toBe("assistentes");
    expect(moduloDoHref("/app/leads/abc")).toBe("funis");
    expect(moduloDoHref("/app/settings/tenant/agenda")).toBe("agenda");
    expect(moduloDoHref("/app/settings/security")).toBeNull();
    expect(moduloDoHref("/app/ai/usage")).toBeNull();
    expect(moduloDoHref("/app/ai/runs")).toBe("analise");
  });

  it("consulta de análise abre a tela de gerente e operação de campanha grava", () => {
    const niveis = niveisDoPreset("campanhas");
    const retrato: RetratoDeAcesso = { ...base, personalizado: true, niveis: niveis ?? {} };
    expect(podeAbrirPeloAcesso(retrato, "analise", { role: "agent", minRole: "manager" })).toBe(true);
    expect(podeOperarNaPratica(retrato, "campanhas", { role: "agent", minRole: "manager" })).toBe(true);
    expect(podeOperarNaPratica(retrato, "contatos", { role: "agent", minRole: "agent" })).toBe(false);
    expect(podeOperarNaPratica(base, "campanhas", { role: "agent", minRole: "manager" })).toBe(false);
    expect(podeAbrirPeloAcesso(base, "analise", { role: "agent", minRole: "manager" })).toBe(false);
  });

  it("só campanhas some o hub de IA e resume o recorte", () => {
    const niveis = niveisDoPreset("campanhas");
    const retrato: RetratoDeAcesso = { ...base, personalizado: true, niveis: niveis ?? {} };
    expect(hubDeIaVisivel(retrato, { role: "agent" })).toBe(true);
    expect(
      hubDeIaVisivel(
        { ...retrato, niveis: { ...retrato.niveis, analise: "nenhum" } },
        { role: "agent" },
      ),
    ).toBe(false);
    expect(resumoDoAcesso(retrato)).toMatch(/Campanhas/);
    expect(resumoDoAcesso({ ...retrato, personalizado: false })).toBe("Como a função.");
  });

  it("gravação da API cai no módulo do recurso, e o funil recorta a conversa", () => {
    expect(moduloDoResource("messages")).toBe("atendimento");
    expect(moduloDoResource("catalogo")).toBe("catalogo");
    const retrato: RetratoDeAcesso = {
      ...base,
      personalizado: true,
      funilEscopo: "escolhidos",
      niveis: { funis: "opera", atendimento: "consulta" },
      funis: [{ pipeline_id: "funil-a", pode_ver: true, pode_atender: false }],
    };
    expect(podeVerFunil(retrato, "funil-a")).toBe(true);
    expect(podeVerFunil(retrato, "funil-b")).toBe(false);
    expect(contatoCabeNoFunil(retrato, [])).toBe(true);
    expect(contatoCabeNoFunil(retrato, ["funil-b"])).toBe(false);
    expect(contatoCabeNoFunil(retrato, ["funil-a", "funil-b"])).toBe(true);
  });

  it("a função desenha o ponto de partida da janela de permissões", () => {
    expect(niveisDaFuncao("viewer").atendimento).toBe("consulta");
    expect(niveisDaFuncao("viewer").campanhas).toBe("nenhum");
    expect(niveisDaFuncao("viewer").assistentes).toBe("nenhum");
    expect(niveisDaFuncao("agent").atendimento).toBe("opera");
    expect(niveisDaFuncao("agent").campanhas).toBe("opera");
    expect(niveisDaFuncao("agent").assistentes).toBe("nenhum");
    expect(niveisDaFuncao("manager").assistentes).toBe("opera");
    expect(niveisDaFuncao("admin").analise).toBe("opera");
  });
});
