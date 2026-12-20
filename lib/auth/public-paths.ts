/**
 * Paths that bypass auth check in middleware.
 * Match precedence: array order. First match wins.
 */
export const PUBLIC_PATHS: RegExp[] = [
  /^\/$/,
  /^\/login(\/.*)?$/,
  // Sair da conta. Pública para a sessão já caída não virar tela de erro:
  // o proxy, sem usuário, redireciona a action e o cliente mostra "Algo deu errado".
  /^\/sair$/,
  /^\/signup$/,
  // Página comercial. Quem não tem conta não se cadastra: a conta nasce com o
  // administrador. O link "Não tem conta?" do login aponta para cá.
  /^\/comercial$/,
  // Tutorial do modo misto. Página de produto, sem sessão, para o comercial
  // mandar o link. O PDF ao lado é o mesmo texto para imprimir.
  /^\/ajuda\/modo-misto$/,
  /^\/ajuda\/modo-misto\.pdf$/,
  // Relatório do ajuste da Absoluta, para o comercial testar sem login.
  /^\/ajuste1\.html$/,
  // Análise dos agentes, HTML e PDF, para abrir sem login.
  /^\/analise-agentes-absoluta\.html$/,
  /^\/analise-agentes-absoluta\.pdf$/,
  // Comparação para a reunião comercial. O link está em /comercial e no Meu Assessor.
  /^\/briefings\/squad-para-tatiana\.pdf$/,
  // Manual do que o escritório manda ao CRM e do que chega na inteligência.
  /^\/ajuda\/facejus$/,
  /^\/ajuda\/escritorio$/,
  // Ajuda geral do atendimento. Página e PDF para o comercial mandar sem login.
  // As figuras moram em /ajuda/atendimento/*.png, no mesmo recorte.
  /^\/ajuda\/atendimento$/,
  /^\/ajuda\/atendimento\.pdf$/,
  /^\/ajuda\/atendimento\/[a-z0-9-]+\.png$/,
  /^\/auth\/confirm$/,
  /^\/403$/,
  /^\/admin\/forbidden$/,
  /^\/404$/,
  /^\/500$/,
  /^\/503$/,
  /^\/api\/v1\/health$/,
  // Conector MOOPE: Bearer da chave (launch/events) ou token de 90s (entrar).
  // Sem cookie. A rota GET /api/v1/integrations/moope (CRUD) NÃO entra.
  /^\/api\/v1\/integrations\/moope\/(launch|events|entrar|send|reconcile|provision|channel|ia-credencial|agenda|acoes|pulso|leads|funil)$/,
  // O escritório troca o código de uso único. A tela que cria o código continua com sessão.
  /^\/api\/v1\/integrations\/facejus\/resgatar$/,
  // Quadro do funil: lista, board e as ações do card. UUID no caminho; o resto
  // continua com sessão. Sem esta linha o proxy manda o Bearer para o login.
  /^\/api\/v1\/integrations\/moope\/funil\/quadros(?:\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}(?:\/cards\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}(?:\/(?:mover|ganhar|perder|proximo-passo|historico))?)?)?$/,
  // O Assessor liga/desliga o aviso de lead. Segredo no header, conferido na rota.
  // GET/POST /api/v1/integrations/assessor (a tela) NÃO entra: continua com sessão.
  /^\/api\/v1\/integrations\/assessor\/comando$/,
  /^\/api\/v1\/integrations\/assessor\/consulta$/,
  /^\/api\/v1\/integrations\/assessor\/copia$/,
  /^\/api\/v1\/webhooks\//,
  /^\/api\/v1\/cron\//,
  // Heartbeat do agente do host (bearer INTERNAL_SECRET/INTERNAL_CRON_SECRET,
  // checado dentro da própria rota) — sem cookie de sessão, igual /cron/.
  /^\/api\/v1\/system\/agent$/,
  /^\/api\/internal\//,
  /^\/api\/mcp(\/.*)?$/,
  // O ChatGPT abre o login desta instalação. A autorização em si está em /api/mcp.
  /^\/conectar-chatgpt$/,
  /^\/\.well-known\/oauth-protected-resource(\/.*)?$/,
  /^\/\.well-known\/oauth-authorization-server$/,
  /^\/_next\//,
  /^\/favicon\.ico$/,
  // O ícone da aba (`app/icon.tsx`), que o `<head>` de TODA página pede —
  // inclusive o do `/login`, antes de existir sessão. Precisa de entrada
  // própria porque o matcher do `proxy.ts:128` só dispensa caminho COM
  // extensão: `/favicon.ico` passa por ele, `/icon` não. Medido em produção
  // antes desta linha: `GET /icon` → 307 para `/login?next=%2Ficon`, enquanto
  // `/icon.png` (inexistente) devolvia 404 — a diferença é só a extensão.
  /^\/icon$/,
  /^\/team\/accept-invite\/.+$/,
  /^\/account-suspended$/,
  // Documentos legais. O checkbox obrigatório de `/onboarding/welcome` linka os
  // dois, e o aceite acontece antes de a pessoa ter qualquer coisa no sistema —
  // exigir sessão para LER o que se está aceitando inverte a ordem. Âncorado nos
  // dois nomes de propósito: `/^\/legal/` deixaria qualquer sub-path futuro
  // nascer público de carona.
  /^\/legal\/(terms|privacy)$/,
  // Volta do Instagram Login. O cookie de sessão é SameSite=Strict e a Meta
  // não o manda; sem esta linha o proxy devolve JSON `unauthenticated`.
  // A rota ainda exige o `state` HMAC + o cookie Lax `dc_ig_oauth`.
  /^\/api\/v1\/channels\/direct\/oauth\/callback$/,
  // Volta do login do Facebook para o Meta Business. Mesmo motivo do Direct:
  // o cookie de sessão é Strict e a Meta não o manda.
  /^\/api\/v1\/channels\/meta-business\/oauth\/callback$/,
];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((re) => re.test(pathname));
}
