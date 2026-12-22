/**
 * Acesso da pessoa dentro da empresa.
 *
 * Duas camadas, como no controle de módulos da operação, sem copiar o modelo
 * de usuário-pai:
 * 1. A instalação libera cotas e módulos do cliente.
 * 2. O admin da empresa diz, para cada subusuário, se o módulo some, se só
 *    consulta, ou se opera — e quais funis vê e atende.
 *
 * Sem personalização, o papel de hoje continua. O responsável não é recortado.
 */

import { ROLE_RANK, type Role } from "@/lib/auth/types";

export const MODULOS_DE_ACESSO = [
  "atendimento",
  "funis",
  "contatos",
  "catalogo",
  "agenda",
  "campanhas",
  "radar",
  "assistentes",
  "bots",
  "conhecimento",
  "analise",
] as const;

export type ModuloDeAcesso = (typeof MODULOS_DE_ACESSO)[number];
export type NivelDeAcesso = "nenhum" | "consulta" | "opera";
export type PresetDeAcesso = "papel" | "atendimento" | "campanhas" | "atendimento_e_campanhas";

export const ROTULO_DO_MODULO: Record<ModuloDeAcesso, { titulo: string; detalhe: string }> = {
  atendimento: { titulo: "Atendimento", detalhe: "Caixa de entrada e respostas rápidas." },
  funis: { titulo: "Funis", detalhe: "Ver o quadro e, se operar, mover e atender o card." },
  contatos: { titulo: "Contatos", detalhe: "Ficha, histórico e proposta." },
  catalogo: { titulo: "Produtos e serviços", detalhe: "O catálogo da empresa." },
  agenda: { titulo: "Agenda", detalhe: "O que está marcado e quem atende." },
  campanhas: { titulo: "Campanhas", detalhe: "Disparo para a base." },
  radar: { titulo: "Radar", detalhe: "Quem esfriou e ainda está aberto." },
  assistentes: { titulo: "Assistentes de IA", detalhe: "Consulta vê. Opera cria e edita, dentro da cota." },
  bots: { titulo: "Bots", detalhe: "Menu do WhatsApp e recados. Consulta vê. Opera edita, dentro da cota." },
  conhecimento: { titulo: "Conhecimento", detalhe: "O que o assistente sabe da empresa." },
  analise: { titulo: "Análise", detalhe: "Desempenho, evolução e diagnóstico." },
};

export const PRESETS: Record<
  Exclude<PresetDeAcesso, "papel">,
  { titulo: string; niveis: Record<ModuloDeAcesso, NivelDeAcesso> }
> = {
  atendimento: {
    titulo: "Só atendimento e funil",
    niveis: {
      atendimento: "opera",
      funis: "opera",
      contatos: "opera",
      catalogo: "consulta",
      agenda: "opera",
      campanhas: "nenhum",
      radar: "consulta",
      assistentes: "nenhum",
      bots: "nenhum",
      conhecimento: "nenhum",
      analise: "nenhum",
    },
  },
  campanhas: {
    titulo: "Só campanhas",
    niveis: {
      atendimento: "nenhum",
      funis: "nenhum",
      contatos: "consulta",
      catalogo: "nenhum",
      agenda: "nenhum",
      campanhas: "opera",
      radar: "nenhum",
      assistentes: "nenhum",
      bots: "nenhum",
      conhecimento: "nenhum",
      analise: "consulta",
    },
  },
  atendimento_e_campanhas: {
    titulo: "Atendimento e campanhas",
    niveis: {
      atendimento: "opera",
      funis: "opera",
      contatos: "opera",
      catalogo: "consulta",
      agenda: "opera",
      campanhas: "opera",
      radar: "consulta",
      assistentes: "nenhum",
      bots: "nenhum",
      conhecimento: "nenhum",
      analise: "consulta",
    },
  },
};

const MODULO_SET = new Set<string>(MODULOS_DE_ACESSO);

export function ehModuloDeAcesso(valor: string): valor is ModuloDeAcesso {
  return MODULO_SET.has(valor);
}

export function ehNivelDeAcesso(valor: string): valor is NivelDeAcesso {
  return valor === "nenhum" || valor === "consulta" || valor === "opera";
}

export function ehPresetDeAcesso(valor: string): valor is PresetDeAcesso {
  return valor === "papel" || valor === "atendimento" || valor === "campanhas" || valor === "atendimento_e_campanhas";
}

/** Telas que o módulo abre. O que não está aqui segue só o papel. */
export function moduloDoHref(href: string): ModuloDeAcesso | null {
  if (href === "/app/inbox" || href.startsWith("/app/inbox/") || href === "/app/templates") return "atendimento";
  if (
    href === "/app/kanban" ||
    href.startsWith("/app/pipelines/") ||
    href.startsWith("/app/leads/") ||
    href === "/app/settings/tenant/pipelines"
  ) {
    return "funis";
  }
  if (href === "/app/contacts" || href.startsWith("/app/contacts/")) return "contatos";
  if (href === "/app/catalogo" || href === "/app/casa") return "catalogo";
  if (
    href === "/app/agenda" ||
    href.startsWith("/app/agenda/") ||
    href === "/app/settings/tenant/agenda"
  ) {
    return "agenda";
  }
  if (href === "/app/campanhas" || href.startsWith("/app/campanhas/")) return "campanhas";
  if (href === "/app/radar") return "radar";
  if (
    href === "/app/ai/agents" ||
    href.startsWith("/app/ai/agents/") ||
    href === "/app/ai/routers" ||
    href.startsWith("/app/ai/routers/") ||
    href === "/app/ai/inbox" ||
    href === "/app/ai/proposals"
  ) {
    return "assistentes";
  }
  if (href === "/app/ai/followups" || href.startsWith("/app/ai/followups/")) return "bots";
  if (
    href === "/app/ai/knowledge/sources" ||
    href.startsWith("/app/ai/knowledge/") ||
    href === "/app/ai/memory" ||
    href === "/app/ai/skills"
  ) {
    return "conhecimento";
  }
  if (
    href === "/app/metrics" ||
    href === "/app/analise" ||
    href === "/app/ai/evolution" ||
    href === "/app/ai/cases" ||
    href === "/app/ai/runs"
  ) {
    return "analise";
  }
  return null;
}

export interface RetratoDeAcesso {
  personalizado: boolean;
  responsavel: boolean;
  funilEscopo: "todos" | "escolhidos";
  niveis: Partial<Record<ModuloDeAcesso, NivelDeAcesso>>;
  modulosDaEmpresa: Partial<Record<ModuloDeAcesso, boolean>>;
  funis: Array<{ pipeline_id: string; pode_ver: boolean; pode_atender: boolean }>;
}

export function moduloDaEmpresaLigado(
  retrato: Pick<RetratoDeAcesso, "modulosDaEmpresa"> | null | undefined,
  modulo: ModuloDeAcesso,
): boolean {
  if (!retrato) return true;
  return retrato.modulosDaEmpresa[modulo] !== false;
}

/**
 * Nível efetivo. `papel` significa: não há recorte, o papel decide como hoje.
 * Plataforma e responsável operam o que a empresa tem ligado.
 */
export function nivelEfetivo(
  retrato: RetratoDeAcesso | null | undefined,
  modulo: ModuloDeAcesso,
  opts: { platformAdmin?: boolean; role?: Role | null } = {},
): NivelDeAcesso | "papel" {
  if (opts.platformAdmin) return "opera";
  if (!moduloDaEmpresaLigado(retrato, modulo)) return "nenhum";
  if (!retrato || retrato.responsavel || !retrato.personalizado) return "papel";
  return retrato.niveis[modulo] ?? "nenhum";
}

export function podeVerModulo(
  retrato: RetratoDeAcesso | null | undefined,
  modulo: ModuloDeAcesso,
  opts: { platformAdmin?: boolean; role?: Role | null; minRole?: Role } = {},
): boolean {
  const nivel = nivelEfetivo(retrato, modulo, opts);
  if (nivel === "nenhum") return false;
  if (nivel === "papel") {
    if (!opts.role) return Boolean(opts.platformAdmin);
    return ROLE_RANK[opts.role] >= ROLE_RANK[opts.minRole ?? "viewer"];
  }
  return true;
}

export function podeOperarModulo(
  retrato: RetratoDeAcesso | null | undefined,
  modulo: ModuloDeAcesso,
  opts: { platformAdmin?: boolean } = {},
): boolean {
  const nivel = nivelEfetivo(retrato, modulo, opts);
  if (nivel === "papel") return true;
  return nivel === "opera";
}

/**
 * A tela abre. Sem recorte, o papel de hoje continua.
 * Com recorte, consulta ou opera bastam — inclusive quando o papel sozinho não abriria.
 */
export function podeAbrirPeloAcesso(
  retrato: RetratoDeAcesso | null | undefined,
  modulo: ModuloDeAcesso,
  opts: { platformAdmin?: boolean; role?: Role | null; minRole?: Role } = {},
): boolean {
  if (opts.platformAdmin) return true;
  if (!podeVerModulo(retrato, modulo, opts)) return false;
  if (retrato?.personalizado && !retrato.responsavel) return true;
  if (!opts.role) return false;
  return ROLE_RANK[opts.role] >= ROLE_RANK[opts.minRole ?? "viewer"];
}

/**
 * A pessoa grava neste módulo. Sem recorte, vale o papel mínimo de sempre.
 * Com recorte, só Opera grava — e o papel curto deixa de barrar.
 */
export function podeOperarNaPratica(
  retrato: RetratoDeAcesso | null | undefined,
  modulo: ModuloDeAcesso,
  opts: { platformAdmin?: boolean; role?: Role | null; minRole?: Role } = {},
): boolean {
  if (opts.platformAdmin) return true;
  if (!moduloDaEmpresaLigado(retrato, modulo)) return false;
  if (retrato?.responsavel) return true;
  if (retrato?.personalizado) return (retrato.niveis[modulo] ?? "nenhum") === "opera";
  if (!opts.role) return false;
  return ROLE_RANK[opts.role] >= ROLE_RANK[opts.minRole ?? "agent"];
}

export function niveisDoPreset(preset: PresetDeAcesso): Record<ModuloDeAcesso, NivelDeAcesso> | null {
  if (preset === "papel") return null;
  return PRESETS[preset].niveis;
}

/**
 * O que a função já abre, para a janela de permissões mostrar o ponto de partida.
 * Sem recorte o papel continua valendo; isto só desenha o que a pessoa já faz.
 */
const PAPEL_MINIMO_PARA_VER: Record<ModuloDeAcesso, Role> = {
  atendimento: "viewer",
  funis: "viewer",
  contatos: "viewer",
  catalogo: "viewer",
  agenda: "viewer",
  campanhas: "agent",
  radar: "viewer",
  assistentes: "manager",
  bots: "manager",
  conhecimento: "manager",
  analise: "manager",
};

export function niveisDaFuncao(role: Role): Record<ModuloDeAcesso, NivelDeAcesso> {
  const niveis = {} as Record<ModuloDeAcesso, NivelDeAcesso>;
  for (const modulo of MODULOS_DE_ACESSO) {
    if (ROLE_RANK[role] < ROLE_RANK[PAPEL_MINIMO_PARA_VER[modulo]]) {
      niveis[modulo] = "nenhum";
    } else if (ROLE_RANK[role] < ROLE_RANK.agent) {
      niveis[modulo] = "consulta";
    } else {
      niveis[modulo] = "opera";
    }
  }
  return niveis;
}

/** Recurso da API → módulo. Sem isto, a rota só pergunta o papel. */
const MODULO_DO_RESOURCE: Record<string, ModuloDeAcesso> = {
  messages: "atendimento",
  conversations: "atendimento",
  conversation_notes: "atendimento",
  conversation_media: "atendimento",
  conversation_assignment_events: "atendimento",
  contacts: "contatos",
  catalogo: "catalogo",
  agenda: "agenda",
  calendar_event_types: "agenda",
  calendar_connections: "agenda",
  ai_agents: "assistentes",
  flywheel_proposals: "assistentes",
  followup_flows: "bots",
  followup_queue: "bots",
  followup_enrollments: "bots",
  followup_promises: "bots",
};

export function moduloDoResource(resource: string): ModuloDeAcesso | null {
  return MODULO_DO_RESOURCE[resource] ?? null;
}

export function podeVerFunil(
  retrato: RetratoDeAcesso | null | undefined,
  pipelineId: string,
): boolean {
  if (!retrato || retrato.responsavel || !retrato.personalizado) return true;
  if ((retrato.niveis.funis ?? "nenhum") === "nenhum") return false;
  if (retrato.funilEscopo !== "escolhidos") return true;
  return retrato.funis.some((funil) => funil.pipeline_id === pipelineId && funil.pode_ver);
}

/**
 * A conversa entra na caixa desta pessoa.
 * Sem card, o contato novo continua visível. Com card, basta um funil que ela vê.
 */
export function contatoCabeNoFunil(
  retrato: RetratoDeAcesso | null | undefined,
  pipelineIds: readonly string[],
): boolean {
  if (!retrato || retrato.responsavel || !retrato.personalizado) return true;
  if (pipelineIds.length === 0) return true;
  return pipelineIds.some((id) => podeVerFunil(retrato, id));
}

const MODULOS_DA_IA: ModuloDeAcesso[] = ["assistentes", "bots", "conhecimento", "analise"];

/** Hub de IA só existe se alguma tela de IA ainda abre. */
export function hubDeIaVisivel(
  retrato: RetratoDeAcesso | null | undefined,
  opts: { platformAdmin?: boolean; role?: Role | null } = {},
): boolean {
  if (opts.platformAdmin) return true;
  return MODULOS_DA_IA.some((modulo) =>
    podeVerModulo(retrato, modulo, { role: opts.role, minRole: "viewer" }),
  );
}

/** Frase curta para a coluna Permissões da Equipe. */
export function resumoDoAcesso(retrato: Pick<RetratoDeAcesso, "personalizado" | "responsavel" | "funilEscopo" | "niveis" | "funis">): string {
  if (retrato.responsavel) return "Vê e opera a empresa.";
  if (!retrato.personalizado) return "Como a função.";
  const abertos = MODULOS_DE_ACESSO.filter((modulo) => {
    const nivel = retrato.niveis[modulo] ?? "nenhum";
    return nivel === "consulta" || nivel === "opera";
  }).map((modulo) => {
    const nivel = retrato.niveis[modulo] ?? "nenhum";
    const nome = ROTULO_DO_MODULO[modulo].titulo;
    return nivel === "consulta" ? `${nome} em consulta` : nome;
  });
  const funis =
    retrato.funilEscopo === "escolhidos"
      ? `${retrato.funis.filter((f) => f.pode_ver).length} funis`
      : null;
  if (abertos.length === 0) return "Nenhum módulo.";
  return [abertos.slice(0, 3).join(" · "), abertos.length > 3 ? `+${abertos.length - 3}` : null, funis]
    .filter(Boolean)
    .join(" · ");
}
