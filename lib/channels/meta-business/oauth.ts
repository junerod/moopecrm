/**
 * Consentimento do Meta Business — login do Facebook, não o do Instagram.
 *
 * O app do Direct só aceita `instagram_business_*`. Anúncio, verba e
 * campanha pedem a Marketing API. Se o app ainda não tiver esses escopos,
 * a Meta recusa e a tela diz o que falta, em vez de inventar número.
 */
import type { AppMeta } from "@/lib/channels/instagram/oauth";

export const ESCOPOS_DO_NEGOCIO = [
  "ads_read",
  "business_management",
  "pages_show_list",
  "pages_read_engagement",
] as const;

export const COOKIE_DO_RETORNO_NEGOCIO = "dc_meta_negocio";

export function montarUrlDoNegocio(input: {
  app: AppMeta;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(`https://www.facebook.com/${input.app.graphVersion}/dialog/oauth`);
  url.searchParams.set("client_id", input.app.appId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("state", input.state);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", ESCOPOS_DO_NEGOCIO.join(","));
  return url.toString();
}

export interface PessoaDoNegocio {
  userId: string;
  nome: string | null;
  token: string;
}

export async function trocarCodigoPorNegocio(input: {
  app: AppMeta;
  code: string;
  redirectUri: string;
  fetchImpl?: typeof fetch;
}): Promise<PessoaDoNegocio | { erro: string }> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const curto = await pedirToken(fetchImpl, input.app, input.code, input.redirectUri);
  if ("erro" in curto) return curto;
  const longo = await alongarToken(fetchImpl, input.app, curto.token);
  const token = "erro" in longo ? curto.token : longo.token;
  const eu = await fetchImpl(`https://graph.facebook.com/${input.app.graphVersion}/me?fields=id,name`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = (await eu.json().catch(() => ({}))) as { id?: string; name?: string };
  if (!body.id) return { erro: "pessoa_ausente" };
  return { userId: String(body.id), nome: body.name?.trim() || null, token };
}

async function pedirToken(
  fetchImpl: typeof fetch,
  app: AppMeta,
  code: string,
  redirectUri: string,
): Promise<{ token: string } | { erro: string }> {
  const url = new URL(`https://graph.facebook.com/${app.graphVersion}/oauth/access_token`);
  url.searchParams.set("client_id", app.appId);
  url.searchParams.set("client_secret", app.appSecret);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("code", code);
  const res = await fetchImpl(url);
  const body = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error?: { message?: string };
  };
  if (!body.access_token) return { erro: body.error?.message ?? `http_${res.status}` };
  return { token: body.access_token };
}

async function alongarToken(
  fetchImpl: typeof fetch,
  app: AppMeta,
  curto: string,
): Promise<{ token: string } | { erro: string }> {
  const url = new URL(`https://graph.facebook.com/${app.graphVersion}/oauth/access_token`);
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", app.appId);
  url.searchParams.set("client_secret", app.appSecret);
  url.searchParams.set("fb_exchange_token", curto);
  const res = await fetchImpl(url);
  const body = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error?: { message?: string };
  };
  if (!body.access_token) return { erro: body.error?.message ?? `http_${res.status}` };
  return { token: body.access_token };
}
