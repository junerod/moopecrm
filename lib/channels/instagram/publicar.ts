/**
 * Publicar só com aprovação e com uma imagem em https.
 * Legenda sem imagem não chama a rede: o Instagram não publica texto puro.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { estadoDoDirect } from "./connect";
import { resolveDirectCreds } from "./credentials";
import { buscarTrabalho, gravarDesfecho } from "./trabalhos";
export function imagemPublicaHttps(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  return true;
}

export async function publicarImagemAprovada(input: {
  token: string;
  accountId: string;
  graphVersion: string;
  legenda: string;
  imagemUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true; id: string } | { ok: false; motivo: "sem_imagem" | "sem_permissao" | "rede"; detalhe?: string }> {
  if (!imagemPublicaHttps(input.imagemUrl)) return { ok: false, motivo: "sem_imagem" };
  const fetchImpl = input.fetchImpl ?? fetch;
  const base = `https://graph.instagram.com/${input.graphVersion}/${encodeURIComponent(input.accountId)}`;
  try {
    const criado = await fetchImpl(`${base}/media`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ image_url: input.imagemUrl.trim(), caption: input.legenda }),
    });
    const corpo = (await criado.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };
    if (!criado.ok || corpo.error || !corpo.id) {
      const detalhe = corpo.error?.message ?? `http_${criado.status}`;
      const permissao = criado.status === 400 || criado.status === 403;
      return { ok: false, motivo: permissao ? "sem_permissao" : "rede", detalhe };
    }
    const publicado = await fetchImpl(`${base}/media_publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ creation_id: corpo.id }),
    });
    const fim = (await publicado.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };
    if (!publicado.ok || fim.error || !fim.id) {
      const detalhe = fim.error?.message ?? `http_${publicado.status}`;
      return {
        ok: false,
        motivo: publicado.status === 400 || publicado.status === 403 ? "sem_permissao" : "rede",
        detalhe,
      };
    }
    return { ok: true, id: fim.id };
  } catch {
    return { ok: false, motivo: "rede" };
  }
}

export async function publicarTrabalhoAprovado(
  admin: SupabaseClient,
  input: { organizationId: string; id: string; imagemUrl: string; fetchImpl?: typeof fetch },
): Promise<{ ok: true; id: string } | { ok: false; motivo: string; detalhe?: string }> {
  const trabalho = await buscarTrabalho(admin, input.organizationId, input.id);
  if (!trabalho) return { ok: false, motivo: "Não achei esse rascunho." };
  if (trabalho.kind !== "rascunho") {
    return { ok: false, motivo: "Leitura de concorrente não se publica." };
  }
  if (trabalho.status !== "aprovado" && trabalho.status !== "falhou") {
    return { ok: false, motivo: "Aprove o rascunho antes de publicar." };
  }
  if (!imagemPublicaHttps(input.imagemUrl)) {
    return {
      ok: false,
      motivo: "Falta uma imagem em https público. Legenda sozinha não sai.",
    };
  }
  const estado = await estadoDoDirect(admin, input.organizationId, "http://local");
  if (!estado.accountId) return { ok: false, motivo: "Nenhuma conta conectada." };
  const creds = await resolveDirectCreds(admin, {
    organizationId: input.organizationId,
    accountId: estado.accountId,
  });
  if (!creds) return { ok: false, motivo: "Sem token para publicar." };
  const publicado = await publicarImagemAprovada({
    token: creds.token,
    accountId: creds.accountId,
    graphVersion: creds.graphVersion,
    legenda: trabalho.corpo,
    imagemUrl: input.imagemUrl,
    fetchImpl: input.fetchImpl,
  });
  const contexto = {
    ...trabalho.contexto,
    imagem_url: input.imagemUrl.trim(),
    ...(publicado.ok ? { media_id: publicado.id } : { falha: publicado.detalhe ?? publicado.motivo }),
  };
  await gravarDesfecho(admin, {
    organizationId: input.organizationId,
    id: trabalho.id,
    status: publicado.ok ? "publicado" : "falhou",
    contexto,
  });
  if (!publicado.ok) {
    return { ok: false, motivo: publicado.detalhe ?? "A Meta não publicou.", detalhe: publicado.motivo };
  }
  return { ok: true, id: publicado.id };
}
