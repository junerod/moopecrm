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
    href === "/app/settings/tenant/pipelines"
  ) {
    return "funis";
  }
  if (href === "/app/contacts" || href.startsWith("/app/contacts/")) return "contatos";
  if (href === "/app/catalogo" || href === "/app/casa") return "catalogo";
  if (href === "/app/agenda" || href.startsWith("/app/agenda/")) return "agenda";
  if (href === "/app/campanhas" || href.startsWith("/app/campanhas/")) return "campanhas";
  if (href === "/app/radar") return "radar";
  if (href === "/app/ai/agents" || href.startsWith("/app/ai/agents/")) return "assistentes";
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
    href === "/app/ai/runs" ||
    href === "/app/ai/usage"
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

export function niveisDoPreset(preset: PresetDeAcesso): Record<ModuloDeAcesso, NivelDeAcesso> | null {
  if (preset === "papel") return null;
  return PRESETS[preset].niveis;
}
