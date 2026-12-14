import { CAPITULOS } from "@/lib/manual/conteudo";
import { NAV_DESTINATIONS } from "@/lib/navigation/registry";

export const PARAM_AJUDA = "ajuda";
export const CHAVE_TELA_ANTES = "tela-antes-do-manual";

export function ehCapituloDoManual(id: string | null | undefined): id is string {
  return Boolean(id && CAPITULOS.some((c) => c.id === id));
}

export function hrefDoCapitulo(id: string): string {
  return `/app/manual/${id}`;
}

export function hrefComAjuda(pathname: string, search: string, capitulo: string): string {
  const p = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  p.set(PARAM_AJUDA, capitulo);
  const q = p.toString();
  return q ? `${pathname}?${q}` : pathname;
}

export function hrefSemAjuda(pathname: string, search: string): string {
  const p = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  p.delete(PARAM_AJUDA);
  const q = p.toString();
  return q ? `${pathname}?${q}` : pathname;
}

const POR_CAMINHO: ReadonlyArray<readonly [string, string]> = [
  ["/app/modelos-prontos", "modelos"],
  ["/app/meu-modelo", "meu-modelo"],
  ["/app/campanhas/nova", "campanha-nova"],
  ["/app/campanhas", "campanhas"],
  ["/app/inbox", "mensagens"],
  ["/app/templates", "respostas"],
  ["/app/connections", "conexoes"],
  ["/app/instagram", "instagram"],
  ["/app/integrations/moope", "moope"],
  ["/app/integrations/facejus", "facejus"],
  ["/app/integrations/assessor", "assessor"],
  ["/app/webhooks", "webhooks"],
  ["/app/ai/knowledge", "conhecimento"],
  ["/app/ai/agents", "agente"],
  ["/app/ai/followups", "follow-up"],
  ["/app/ai/routers", "roteadores"],
  ["/app/ai/credentials", "chaves"],
  ["/app/ai/providers", "provedores"],
  ["/app/ai/memory", "memoria"],
  ["/app/ai/skills", "skills"],
  ["/app/ai/cases", "casos"],
  ["/app/ai/inbox", "alertas"],
  ["/app/ai/proposals", "propostas"],
  ["/app/ai/runs", "execucoes"],
  ["/app/ai/usage", "uso"],
  ["/app/ai/evolution", "evolucao"],
  ["/app/ai", "hub-ia"],
  ["/app/kanban", "funil"],
  ["/app/pipelines", "funil"],
  ["/app/contacts", "contatos"],
  ["/app/agenda", "agenda"],
  ["/app/radar", "radar"],
  ["/app/settings/tenant/agenda", "agenda"],
  ["/app/settings/tenant/pipelines", "etapas"],
  ["/app/settings/profile", "perfil"],
  ["/app/settings/security", "seguranca"],
  ["/app/settings/notifications", "notificacoes"],
  ["/app/settings/atendimento", "distribuicao"],
  ["/app/settings/tenant", "organizacao"],
  ["/app/settings/business", "negocio"],
  ["/app/settings/perfil", "perfil-negocio"],
  ["/app/settings/marca", "marca"],
  ["/app/settings/billing", "cobranca"],
  ["/app/settings/api-tokens", "tokens"],
  ["/app/lgpd", "lgpd"],
  ["/app/audit", "auditoria"],
  ["/app/analise", "analise"],
  ["/app/settings/mcp", "conectar"],
  ["/app/conectar", "conectar"],
  ["/app/metrics", "desempenho"],
  ["/app/team/invite", "convite"],
  ["/app/team", "equipe"],
  ["/app/manual", "como-usar"],
  ["/app/inicio", "inicio"],
];

export function capituloSugerido(pathname: string): string {
  const achado = POR_CAMINHO.find(([prefixo]) => pathname === prefixo || pathname.startsWith(`${prefixo}/`));
  return achado?.[1] ?? "primeiro-acesso";
}

export function rotuloDaTela(pathname: string): string {
  const exato = NAV_DESTINATIONS.find((d) => d.href === pathname);
  if (exato) return exato.label;
  const prefixo = NAV_DESTINATIONS.filter(
    (d) => pathname === d.href || pathname.startsWith(`${d.href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0];
  return prefixo?.label ?? "tela anterior";
}

export function lembrarTela(pathname: string, search: string) {
  if (typeof window === "undefined") return;
  if (pathname === "/app/manual") return;
  window.sessionStorage.setItem(CHAVE_TELA_ANTES, hrefSemAjuda(pathname, search));
}

export function telaAntesDoManual(): string | null {
  if (typeof window === "undefined") return null;
  const v = window.sessionStorage.getItem(CHAVE_TELA_ANTES);
  return v && v !== "/app/manual" ? v : null;
}
