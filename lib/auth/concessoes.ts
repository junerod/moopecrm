/**
 * O que o admin da empresa pode entregar a um subusuário, e o que fica
 * com ele. Ausência de concessão não tira o que o papel já faz.
 *
 * Credencial de IA é da organização e só o admin grava. Não é delegável.
 */

import { ROLE_RANK, type Role } from "@/lib/auth/types";

export const CONCESSOES = ["ai.agents.manage", "ai.bots.manage", "team.manage"] as const;
export type Concessao = (typeof CONCESSOES)[number];

export const ROTULO_DA_CONCESSAO: Record<
  Concessao,
  { titulo: string; detalhe: string; href: string }
> = {
  "ai.agents.manage": {
    titulo: "Criar e editar assistentes",
    detalhe: "Só vale se esta empresa tiver assistentes no que o superadmin liberou.",
    href: "/app/ai/agents",
  },
  "ai.bots.manage": {
    titulo: "Criar e editar bots",
    detalhe: "O menu do WhatsApp e os recados. A mesma trava de assistentes.",
    href: "/app/ai/followups",
  },
  "team.manage": {
    titulo: "Criar e administrar usuários",
    detalhe: "Cadastra subusuário, muda o acesso e tira quem saiu. Não altera o próprio acesso nem o do responsável.",
    href: "/app/team",
  },
};

/** Portas que o pedido pede para NÃO delegar. Ficam com o admin da organização. */
export const SO_O_ADMIN = [
  { titulo: "Credenciais de IA", detalhe: "A chave do provedor vale para a empresa inteira." },
  { titulo: "Provedores e orçamento de IA", detalhe: "Qual modelo gasta, e até quanto." },
  { titulo: "Conexões e integrações", detalhe: "WhatsApp, Instagram, MOOPE e as outras portas." },
  { titulo: "Tokens de API, MCP e LGPD", detalhe: "Chave de sistema e pedido de dados." },
  { titulo: "Marca, módulos e cobrança", detalhe: "Identidade da empresa e o que a instalação liberou." },
] as const;

const CONCESSAO_SET = new Set<string>(CONCESSOES);

export function ehConcessao(valor: string): valor is Concessao {
  return CONCESSAO_SET.has(valor);
}

export function concessaoDoHref(href: string): Concessao | null {
  if (href === "/app/ai/agents" || href.startsWith("/app/ai/agents/")) return "ai.agents.manage";
  if (href === "/app/ai/followups" || href.startsWith("/app/ai/followups/")) return "ai.bots.manage";
  if (href === "/app/team" || href.startsWith("/app/team/")) return "team.manage";
  return null;
}

/** Admin da empresa, ou quem recebeu a permissão de criar e administrar usuários. */
export function podeAdministrarEquipe(role: Role, concessoes: readonly string[]): boolean {
  return ROLE_RANK[role] >= ROLE_RANK.admin || concessoes.includes("team.manage");
}

/** O papel de admin continua gravando. A concessão soma; não substitui. */
export function podeGravarAssistente(
  role: Role,
  concessoes: readonly string[],
  ligados: boolean,
): boolean {
  if (!ligados) return false;
  return ROLE_RANK[role] >= ROLE_RANK.admin || concessoes.includes("ai.agents.manage");
}

/** Gerente já grava bot. A concessão leva a mesma escrita a quem está abaixo. */
export function podeGravarBot(
  role: Role,
  concessoes: readonly string[],
  ligados: boolean,
): boolean {
  if (!ligados) return false;
  return ROLE_RANK[role] >= ROLE_RANK.manager || concessoes.includes("ai.bots.manage");
}
