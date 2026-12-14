/**
 * O contrato que o ChatGPT lê antes de abrir o login.
 *
 * É o mesmo desenho do Facejus e do MOOPE: a porta anuncia o recurso, o
 * ChatGPT manda a pessoa para o login desta instalação, e o token que volta
 * é de uma empresa só — a de quem entrou. Não há chave compartilhada.
 *
 * Puro: não lê env, não fala com banco.
 */
import { createHash, timingSafeEqual } from "node:crypto";

/** ID fixo, para quem preenche o formulário à mão. O registro dinâmico cria outro. */
export const CLIENTE_PUBLICO = "crm";

export const ESCOPO_OAUTH = "mcp:read";

const HOSTS = new Set(["chatgpt.com", "chat.openai.com"]);

/** Só o retorno do ChatGPT. Qualquer outro endereço é recusado antes do login. */
const HOSTS_DO_DOCUMENTO = new Set(["chatgpt.com", "chat.openai.com"]);

/**
 * O ChatGPT não manda o ID `crm`. Ele manda o endereço do próprio documento
 * (`https://chatgpt.com/oauth/client.json`). Só vale se o documento confirma
 * esse ID e o retorno já é um endereço do ChatGPT.
 */
export function documentoDoChatGpt(
  clientId: string,
  redirectUri: string,
  doc: { client_id?: unknown; redirect_uris?: unknown },
): boolean {
  if (!retornoAceito(redirectUri)) return false;
  let url: URL;
  try {
    url = new URL(clientId);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (!HOSTS_DO_DOCUMENTO.has(url.hostname)) return false;
  if (doc.client_id !== clientId) return false;
  return true;
}

export function retornoAceito(uri: string): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (!HOSTS.has(url.hostname)) return false;
  if (url.pathname === "/connector_platform_oauth_redirect") return true;
  return /^\/connector\/oauth\/[A-Za-z0-9_-]+$/.test(url.pathname);
}

export function desafioBate(verifier: string, challenge: string): boolean {
  if (verifier.length < 43 || verifier.length > 128) return false;
  if (!/^[A-Za-z0-9._~-]+$/.test(verifier)) return false;
  const calculado = createHash("sha256").update(verifier).digest("base64url");
  const a = Buffer.from(calculado);
  const b = Buffer.from(challenge);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function metadadosDoRecurso(origem: string) {
  const base = origem.replace(/\/+$/, "");
  return {
    resource: `${base}/api/mcp`,
    authorization_servers: [base],
    scopes_supported: [ESCOPO_OAUTH],
    bearer_methods_supported: ["header"],
  };
}

export function metadadosDoServidor(origem: string) {
  const base = origem.replace(/\/+$/, "");
  return {
    issuer: base,
    authorization_endpoint: `${base}/api/mcp/oauth/authorize`,
    token_endpoint: `${base}/api/mcp/oauth/token`,
    registration_endpoint: `${base}/api/mcp/oauth/register`,
    userinfo_endpoint: `${base}/api/mcp/oauth/userinfo`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
    scopes_supported: [ESCOPO_OAUTH],
  };
}

export function cabecalhoDeDesafio(origem: string): string {
  const base = origem.replace(/\/+$/, "");
  return `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource"`;
}

/** A origem pública desta instalação, a partir do pedido. Sem host, o chamador usa o env. */
export function origemDoPedido(host: string | null, proto: string | null): string | null {
  const h = host?.split(",")[0]?.trim();
  if (!h || h.startsWith("localhost") || h.startsWith("127.")) return null;
  const p = proto?.split(",")[0]?.trim() || "https";
  if (p !== "https" && p !== "http") return null;
  return `${p}://${h}`;
}
