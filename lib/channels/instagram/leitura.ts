/**
 * O que a conta conectada deixa ler, sem inventar alcance.
 *
 * Curtida e comentário vêm do próprio post. Alcance de anúncio não vem
 * neste login — quem pedir, a tela diz que falta, em vez de mostrar zero.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveDirectCreds } from "./credentials";
import { estadoDoDirect, substituirTokenDirect } from "./connect";
import { renovarTokenInstagram } from "./oauth";

export interface PostLido {
  id: string;
  legenda: string;
  tipo: string;
  quando: string | null;
  link: string | null;
  imagem: string | null;
  curtidas: number;
  comentarios: number;
}

export interface ComentarioLido {
  id: string;
  autor: string | null;
  texto: string;
  quando: string | null;
  curtidas: number;
}

const POR_PAGINA = 6;

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

export function ordenarPorResposta(posts: PostLido[]): PostLido[] {
  return [...posts].sort(
    (a, b) => b.comentarios - a.comentarios || b.curtidas - a.curtidas,
  );
}

function urlHttps(v: unknown): string | null {
  const s = str(v);
  if (!s?.startsWith("https://")) return null;
  return s;
}

function imagemDoPost(row: Record<string, unknown>): string | null {
  const tipo = str(row.media_type);
  const thumb = urlHttps(row.thumbnail_url);
  const media = urlHttps(row.media_url);
  if (tipo === "VIDEO") return thumb ?? media;
  return media ?? thumb;
}

export function postsDoCorpo(body: unknown): PostLido[] {
  const data = obj(body)?.data;
  if (!Array.isArray(data)) return [];
  const posts: PostLido[] = [];
  for (const item of data) {
    const row = obj(item);
    const id = str(row?.id);
    if (!row || !id) continue;
    posts.push({
      id,
      legenda: str(row.caption) ?? "",
      tipo: str(row.media_type) ?? "IMAGE",
      quando: str(row.timestamp),
      link: urlHttps(row.permalink),
      imagem: imagemDoPost(row),
      curtidas: num(row.like_count),
      comentarios: num(row.comments_count),
    });
  }
  return posts;
}

export function cursorDaProximaPagina(body: unknown): string | null {
  const paging = obj(obj(body)?.paging);
  const after = str(obj(paging?.cursors)?.after);
  if (!after || !str(paging?.next)) return null;
  return after;
}

export function cursorSeguro(valor: string | null | undefined): string | undefined {
  if (!valor) return undefined;
  if (valor.length > 400 || !/^[A-Za-z0-9_\-=]+$/.test(valor)) return undefined;
  return valor;
}

export function comentariosDoCorpo(body: unknown): ComentarioLido[] {
  const data = obj(body)?.data;
  if (!Array.isArray(data)) return [];
  const lista: ComentarioLido[] = [];
  for (const item of data) {
    const row = obj(item);
    const id = str(row?.id);
    if (!row || !id) continue;
    lista.push({
      id,
      autor: str(row.username),
      texto: str(row.text) ?? "",
      quando: str(row.timestamp),
      curtidas: num(row.like_count),
    });
  }
  return lista;
}

export function contarPorMidia(linhas: unknown[]): Record<string, number> {
  const n: Record<string, number> = {};
  for (const linha of linhas) {
    const meta = obj(obj(linha)?.metadata);
    const id = str(meta?.media_id);
    if (!id) continue;
    n[id] = (n[id] ?? 0) + 1;
  }
  return n;
}

export type MotivoDaLeitura = "sem_permissao" | "token_expirado" | "rede";

export function motivoDaFalha(status: number, message: string, code?: number): MotivoDaLeitura {
  const m = message.toLowerCase();
  if (
    code === 190 ||
    m.includes("session has expired") ||
    m.includes("error validating access token")
  ) {
    return "token_expirado";
  }
  if (status === 400 || status === 403 || m.includes("permission") || m.includes("oauth")) {
    return "sem_permissao";
  }
  return "rede";
}

export async function lerPostsDaConta(
  admin: SupabaseClient,
  organizationId: string,
  fetchImpl: typeof fetch = fetch,
  opcoes: { cursor?: string } = {},
): Promise<
  | { ok: true; nome: string | null; posts: PostLido[]; proximo: string | null }
  | { ok: false; motivo: "sem_conta" | MotivoDaLeitura; detalhe?: string }
> {
  const estado = await estadoDoDirect(admin, organizationId, "http://local");
  if (!estado.connected || !estado.accountId) return { ok: false, motivo: "sem_conta" };
  const creds = await resolveDirectCreds(admin, {
    organizationId,
    accountId: estado.accountId,
  });
  if (!creds) return { ok: false, motivo: "sem_conta" };

  let token = creds.token;
  let lido: { res: Response; body: unknown };
  try {
    lido = await pedirMidia(fetchImpl, creds.graphVersion, token, opcoes.cursor);
  } catch {
    return { ok: false, motivo: "rede" };
  }
  if (!lido.res.ok && creds.source === "session") {
    const falha = falhaDoCorpo(lido.res.status, lido.body);
    if (falha.motivo === "token_expirado") {
      const renovado = await renovarTokenInstagram(fetchImpl, token);
      if ("token" in renovado) {
        const gravou = await substituirTokenDirect(admin, {
          organizationId,
          accountId: creds.accountId,
          token: renovado.token,
        });
        if (gravou) {
          token = renovado.token;
          try {
            lido = await pedirMidia(fetchImpl, creds.graphVersion, token, opcoes.cursor);
          } catch {
            return { ok: false, motivo: "rede" };
          }
        }
      }
    }
  }
  if (!lido.res.ok) {
    const falha = falhaDoCorpo(lido.res.status, lido.body);
    if (falha.motivo === "token_expirado") return { ok: false, motivo: "token_expirado" };
    return { ok: false, motivo: falha.motivo, detalhe: falha.message };
  }
  return {
    ok: true,
    nome: estado.displayName,
    posts: postsDoCorpo(lido.body),
    proximo: cursorDaProximaPagina(lido.body),
  };
}

export async function lerComentariosDaMidia(
  admin: SupabaseClient,
  organizationId: string,
  mediaId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; comentarios: ComentarioLido[] }
  | { ok: false; motivo: "sem_conta" | "midia_invalida" | MotivoDaLeitura; detalhe?: string }
> {
  if (!/^[0-9]{5,40}$/.test(mediaId)) return { ok: false, motivo: "midia_invalida" };
  const estado = await estadoDoDirect(admin, organizationId, "http://local");
  if (!estado.connected || !estado.accountId) return { ok: false, motivo: "sem_conta" };
  const creds = await resolveDirectCreds(admin, {
    organizationId,
    accountId: estado.accountId,
  });
  if (!creds) return { ok: false, motivo: "sem_conta" };
  const fields = "id,text,username,timestamp,like_count";
  const url = `https://graph.instagram.com/${creds.graphVersion}/${mediaId}/comments?fields=${fields}&limit=20`;
  let res: Response;
  try {
    res = await fetchImpl(url, { headers: { Authorization: `Bearer ${creds.token}` } });
  } catch {
    return { ok: false, motivo: "rede" };
  }
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const falha = falhaDoCorpo(res.status, body);
    if (falha.motivo === "token_expirado") return { ok: false, motivo: "token_expirado" };
    return { ok: false, motivo: falha.motivo, detalhe: falha.message };
  }
  return { ok: true, comentarios: comentariosDoCorpo(body) };
}

function falhaDoCorpo(status: number, body: unknown): { motivo: MotivoDaLeitura; message: string } {
  const error = obj(obj(body)?.error);
  const message = str(error?.message) ?? `http_${status}`;
  const code = typeof error?.code === "number" ? error.code : undefined;
  return { motivo: motivoDaFalha(status, message, code), message };
}

async function pedirMidia(
  fetchImpl: typeof fetch,
  graphVersion: string,
  token: string,
  cursor?: string,
): Promise<{ res: Response; body: unknown }> {
  const fields = "id,caption,media_type,media_url,thumbnail_url,timestamp,permalink,like_count,comments_count";
  const depois = cursor ? `&after=${encodeURIComponent(cursor)}` : "";
  const url = `https://graph.instagram.com/${graphVersion}/me/media?fields=${fields}&limit=${POR_PAGINA}${depois}`;
  const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` } });
  const body: unknown = await res.json().catch(() => ({}));
  return { res, body };
}
