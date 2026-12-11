/**
 * O que a conta conectada deixa ler, sem inventar alcance.
 *
 * Curtida e comentário vêm do próprio post. Alcance de anúncio não vem
 * neste login — quem pedir, a tela diz que falta, em vez de mostrar zero.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveDirectCreds } from "./credentials";
import { estadoDoDirect } from "./connect";

export interface PostLido {
  id: string;
  legenda: string;
  tipo: string;
  quando: string | null;
  link: string | null;
  curtidas: number;
  comentarios: number;
}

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
      link: str(row.permalink),
      curtidas: num(row.like_count),
      comentarios: num(row.comments_count),
    });
  }
  return ordenarPorResposta(posts);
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

export function motivoDaFalha(status: number, message: string): "sem_permissao" | "rede" {
  const m = message.toLowerCase();
  if (status === 400 || status === 403 || m.includes("permission") || m.includes("oauth")) {
    return "sem_permissao";
  }
  return "rede";
}

export async function lerPostsDaConta(
  admin: SupabaseClient,
  organizationId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; nome: string | null; posts: PostLido[] }
  | { ok: false; motivo: "sem_conta" | "sem_permissao" | "rede"; detalhe?: string }
> {
  const estado = await estadoDoDirect(admin, organizationId, "http://local");
  if (!estado.connected || !estado.accountId) return { ok: false, motivo: "sem_conta" };
  const creds = await resolveDirectCreds(admin, {
    organizationId,
    accountId: estado.accountId,
  });
  if (!creds) return { ok: false, motivo: "sem_conta" };

  const fields = "id,caption,media_type,timestamp,permalink,like_count,comments_count";
  const url = `https://graph.instagram.com/${creds.graphVersion}/me/media?fields=${fields}&limit=25`;
  let res: Response;
  try {
    res = await fetchImpl(url, { headers: { Authorization: `Bearer ${creds.token}` } });
  } catch {
    return { ok: false, motivo: "rede" };
  }
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = str(obj(obj(body)?.error)?.message) ?? `http_${res.status}`;
    return { ok: false, motivo: motivoDaFalha(res.status, message), detalhe: message };
  }
  return { ok: true, nome: estado.displayName, posts: postsDoCorpo(body) };
}
