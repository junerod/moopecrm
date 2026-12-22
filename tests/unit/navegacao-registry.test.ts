import { describe, expect, it } from "vitest";

import {
  NAV_DESTINATIONS,
  NAV_GROUPS,
  canSee,
  hubSections,
  searchable,
  sidebarGroups,
  textoBuscavel,
} from "@/lib/navigation/registry";

/**
 * O registro é a fonte única da navegação. Estes testes cobrem as projeções
 * puras — quem renderiza (sidebar, hub, ⌘K) não decide nada, só desenha o que
 * sai daqui. A completude do registro contra as rotas de verdade é assunto de
 * `navegacao-completude.test.ts`.
 */

const ADMIN = { platform: false, role: "admin" as const };
const MANAGER = { platform: false, role: "manager" as const };
const AGENT = { platform: false, role: "agent" as const };
const VIEWER = { platform: false, role: "viewer" as const };

function dest(href: string) {
  const d = NAV_DESTINATIONS.find((x) => x.href === href);
  if (!d) throw new Error(`destino ausente do registro: ${href}`);
  return d;
}

describe("integridade do registro", () => {
  it("não tem href duplicado", () => {
    const vistos = new Map<string, number>();
    for (const d of NAV_DESTINATIONS) vistos.set(d.href, (vistos.get(d.href) ?? 0) + 1);
    const duplicados = [...vistos.entries()].filter(([, n]) => n > 1).map(([href]) => href);
    expect(duplicados).toEqual([]);
  });

  it("todo destino aponta para um grupo declarado", () => {
    const ids = new Set(NAV_GROUPS.map((g) => g.id));
    const orfaos = NAV_DESTINATIONS.filter((d) => !ids.has(d.group)).map((d) => d.href);
    expect(orfaos).toEqual([]);
  });

  it("todo destino tem descrição — é o que o hub e o ⌘K mostram", () => {
    const semTexto = NAV_DESTINATIONS.filter((d) => d.description.trim() === "").map((d) => d.href);
    expect(semTexto).toEqual([]);
  });

  it("o ⌘K acha a função pelo nome que a pessoa usa, não só pelo rótulo", () => {
    const inbox = dest("/app/inbox");
    const desempenho = dest("/app/metrics");
    const execucoes = dest("/app/ai/runs");
    expect(textoBuscavel(inbox)).toMatch(/conversas/i);
    expect(textoBuscavel(desempenho)).toMatch(/resultados/i);
    expect(textoBuscavel(execucoes)).toMatch(/erro da ia/i);
    expect(textoBuscavel(dest("/app/connections"))).toMatch(/instagram/i);
    expect(dest("/app/ai/followups").label).toBe("Bots");
    expect(textoBuscavel(dest("/app/ai/followups"))).toMatch(/automa/i);
    expect(textoBuscavel(inbox).toLowerCase()).toContain("instagram");
    expect(textoBuscavel(dest("/app/settings/security"))).toMatch(/senha/i);
  });

  it("todo destino de um grupo com hub declara sua seção", () => {
    const comHub = new Set(NAV_GROUPS.filter((g) => g.hub).map((g) => g.id));
    const semSecao = NAV_DESTINATIONS.filter((d) => comHub.has(d.group) && !d.section).map(
      (d) => d.href,
    );
    expect(semSecao).toEqual([]);
  });
});

describe("canSee", () => {
  it("nega quem está abaixo do minRole", () => {
    expect(canSee(dest("/app/audit"), MANAGER.platform, MANAGER.role)).toBe(true);
    expect(canSee(dest("/app/audit"), AGENT.platform, AGENT.role)).toBe(false);
  });

  it("destino sem minRole é visível até para viewer", () => {
    expect(canSee(dest("/app/inbox"), VIEWER.platform, VIEWER.role)).toBe(true);
  });

  it("acesso personalizado esconde o funil e abre a campanha em consulta", () => {
    const acesso = {
      personalizado: true,
      responsavel: false,
      funilEscopo: "todos" as const,
      niveis: { funis: "nenhum" as const, campanhas: "consulta" as const },
      modulosDaEmpresa: {},
      funis: [],
    };
    expect(canSee(dest("/app/kanban"), false, "agent", [], acesso)).toBe(false);
    expect(canSee(dest("/app/campanhas"), false, "viewer", [], acesso)).toBe(true);
  });

  it("só campanhas tira o grupo de IA da barra, inclusive o hub", () => {
    const acesso = {
      personalizado: true,
      responsavel: false,
      funilEscopo: "todos" as const,
      niveis: {
        atendimento: "nenhum" as const,
        funis: "nenhum" as const,
        campanhas: "opera" as const,
        assistentes: "nenhum" as const,
        bots: "nenhum" as const,
        conhecimento: "nenhum" as const,
        analise: "consulta" as const,
      },
      modulosDaEmpresa: {},
      funis: [],
    };
    const grupos = sidebarGroups(false, "agent", { catalogo: true, diagnostico: true }, [], acesso);
    const hrefs = grupos.flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toContain("/app/campanhas");
    expect(hrefs).not.toContain("/app/kanban");
    expect(hrefs).not.toContain("/app/ai/agents");
    const semNadaDeIa = {
      ...acesso,
      niveis: { ...acesso.niveis, analise: "nenhum" as const },
    };
    const gruposSemIa = sidebarGroups(false, "agent", { catalogo: true, diagnostico: true }, [], semNadaDeIa);
    expect(gruposSemIa.some((g) => g.group.id === "ia")).toBe(false);
  });

  it("platform admin vê tudo, inclusive sem org ativa", () => {
    for (const d of NAV_DESTINATIONS) expect(canSee(d, true, null)).toBe(true);
  });

  it("sem papel e sem ser platform admin não vê nada", () => {
    expect(canSee(dest("/app/inbox"), false, null)).toBe(false);
  });
});

describe("sidebarGroups", () => {
  it("devolve os grupos na ordem declarada em NAV_GROUPS", () => {
    const ordem = sidebarGroups(true, null).map((g) => g.group.id);
    const esperada = NAV_GROUPS.map((g) => g.id).filter((id) => ordem.includes(id));
    expect(ordem).toEqual(esperada);
  });

  it("só inclui destino marcado como sidebar", () => {
    const hrefs = sidebarGroups(true, null).flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toContain("/app/ai/knowledge/sources");
    expect(hrefs).toContain("/app/ai/agents");
    expect(hrefs).toContain("/app/ai/followups");
    expect(hrefs).toContain("/app/inicio");
    expect(hrefs).toContain("/app/inbox");
    expect(hrefs).not.toContain("/app/ai/credentials");
    expect(hrefs).not.toContain("/app/webhooks");
  });

  it("Funis e Contatos sobem para a operação diária", () => {
    const operacao = sidebarGroups(true, null, { catalogo: true, diagnostico: true }).find(
      (g) => g.group.id === "atendimento",
    );
    expect(operacao?.items.map((i) => i.href)).toEqual([
      "/app/inicio",
      "/app/inbox",
      "/app/kanban",
      "/app/contacts",
      "/app/catalogo",
      "/app/casa",
      "/app/agenda",
      "/app/campanhas",
      "/app/radar",
    ]);
  });

  it("módulo desligado sai do menu e o diagnóstico entra quando liga", () => {
    const desligado = sidebarGroups(true, null, { catalogo: false, diagnostico: false }).flatMap(
      (g) => g.items.map((i) => i.href),
    );
    expect(desligado).not.toContain("/app/catalogo");
    expect(desligado).not.toContain("/app/casa");
    expect(desligado).not.toContain("/app/analise");
    expect(desligado).toContain("/app/contacts");
    const soDiagnostico = sidebarGroups(true, null, { catalogo: false, diagnostico: true }).flatMap(
      (g) => g.items.map((i) => i.href),
    );
    expect(soDiagnostico).toContain("/app/analise");
    expect(soDiagnostico).not.toContain("/app/catalogo");
  });

  it("omite o grupo inteiro quando o papel não vê nenhum item dele", () => {
    // CANAIS é todo manager+/admin: um agent não deve ver o título órfão.
    const ids = sidebarGroups(AGENT.platform, AGENT.role).map((g) => g.group.id);
    expect(ids).not.toContain("canais");
    expect(ids).toContain("atendimento");
  });

  it("a ordem dentro do grupo de IA é a do uso real: agentes, follow-ups, roteadores", () => {
    // Provedores e Execuções NÃO entram aqui, e a razão é medida: pô-las na
    // sidebar estourou a dobra em 900px (e2e `navegacao.spec.ts`). Elas seguem
    // o padrão das outras nove telas do grupo — alcançáveis pelo hub "Ver tudo
    // em IA", que é o desenho existente para tela de configuração.
    const ia = sidebarGroups(true, null).find((g) => g.group.id === "ia");
    expect(ia?.items.map((i) => i.href)).toEqual([
      "/app/ai/agents",
      "/app/ai/followups",
      "/app/ai/knowledge/sources",
    ]);
    expect(ia?.group.hub?.href).toBe("/app/ai");
    const integracoes = sidebarGroups(true, null).find((g) => g.group.id === "canais");
    expect(integracoes?.items.map((i) => i.href)).toEqual([
      "/app/connections",
      "/app/instagram",
      "/app/integrations/moope",
      "/app/integrations/facejus",
      "/app/integrations/assessor",
    ]);
  });
});

describe("hubSections", () => {
  it("agrupa a IA nas três etapas da jornada, na ordem", () => {
    const secoes = hubSections("ia", true, null).map((s) => s.section);
    expect(secoes).toEqual(["Montar o agente", "Ensinar o agente", "Acompanhar o agente"]);
  });

  it("o hub mostra também o que já está no sidebar — é inventário, não sobra", () => {
    const hrefs = hubSections("ia", true, null).flatMap((s) => s.items.map((i) => i.href));
    expect(hrefs).toContain("/app/ai/agents");
    expect(hrefs).toContain("/app/ai/knowledge/sources");
  });

  it("Modelos prontos mora junto de Meu Negócio, não enterrado só na URL", () => {
    expect(dest("/app/modelos-prontos").group).toBe("organizacao");
    expect(dest("/app/modelos-prontos").section).toBe("Sua empresa");
    const hrefs = hubSections("organizacao", true, null).flatMap((s) => s.items.map((i) => i.href));
    expect(hrefs).toContain("/app/modelos-prontos");
    expect(hrefs).toContain("/app/meu-modelo");
    expect(hrefs).toContain("/app/settings/business");
  });

  it("não vaza destino acima do papel", () => {
    const hrefs = hubSections("organizacao", VIEWER.platform, VIEWER.role).flatMap((s) =>
      s.items.map((i) => i.href),
    );
    expect(hrefs).not.toContain("/app/settings/api-tokens");
    expect(hrefs).toContain("/app/settings/profile");
  });

  it("MCP fica em Configurações e sai do menu lateral", () => {
    const lateral = sidebarGroups(true, null).flatMap((g) => g.items.map((i) => i.href));
    expect(lateral).not.toContain("/app/settings/mcp");
    expect(lateral).not.toContain("/app/conectar");
    const hub = hubSections("organizacao", true, null).flatMap((s) => s.items.map((i) => i.href));
    expect(hub).toContain("/app/settings/mcp");
    expect(dest("/app/settings/mcp").label).toBe("MCP");
    expect(dest("/app/settings/mcp").group).toBe("organizacao");
    expect(dest("/app/settings/mcp").sidebar).toBeUndefined();
  });

  it("some com a seção que ficou vazia pela permissão", () => {
    const secoes = hubSections("organizacao", VIEWER.platform, VIEWER.role).map((s) => s.section);
    expect(secoes).not.toContain("Dados e acesso");
  });
});

describe("searchable", () => {
  it("expõe todo destino visível, do sidebar ou não", () => {
    const hrefs = searchable(ADMIN.platform, ADMIN.role).map((d) => d.href);
    expect(hrefs).toContain("/app/ai/knowledge/sources");
    expect(hrefs).toContain("/app/inbox");
    expect(hrefs).toContain("/app/modelos-prontos");
  });

  it("respeita o papel", () => {
    const hrefs = searchable(AGENT.platform, AGENT.role).map((d) => d.href);
    expect(hrefs).not.toContain("/app/audit");
    expect(hrefs).not.toContain("/app/team");
  });
});

describe("concessão no menu", () => {
  it("agente com permissão de assistente vê a tela, e sem ela não vê", () => {
    expect(canSee(dest("/app/ai/agents"), false, "agent")).toBe(false);
    expect(canSee(dest("/app/ai/agents"), false, "agent", ["ai.agents.manage"])).toBe(true);
    expect(canSee(dest("/app/ai/credentials"), false, "agent", ["ai.agents.manage"])).toBe(false);
  });

  it("agente com permissão de equipe vê Equipe, e sem ela não vê", () => {
    expect(canSee(dest("/app/team"), false, "agent")).toBe(false);
    expect(canSee(dest("/app/team"), false, "agent", ["team.manage"])).toBe(true);
  });
});
