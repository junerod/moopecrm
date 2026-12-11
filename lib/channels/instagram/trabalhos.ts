/**
 * Rascunho e leitura de concorrente. A linha nasce aberta.
 * Publicar é outro passo, e só depois de aprovado.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { briefDeConcorrente, rascunhoAPartirDoMaterial } from "./brief";
import type { PostLido } from "./leitura";

export const KINDS_DO_TRABALHO = ["rascunho", "concorrente"] as const;
export const STATUS_DO_TRABALHO = [
  "aberto",
  "aprovado",
  "publicado",
  "recusado",
  "falhou",
] as const;

export type KindDoTrabalho = (typeof KINDS_DO_TRABALHO)[number];
export type StatusDoTrabalho = (typeof STATUS_DO_TRABALHO)[number];

export interface TrabalhoDePresenca {
  id: string;
  kind: KindDoTrabalho;
  status: StatusDoTrabalho;
  titulo: string;
  corpo: string;
  contexto: Record<string, unknown>;
  created_at: string;
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function tabelaAusente(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = error.message ?? "";
  return error.code === "42P01" || error.code === "PGRST205" || msg.includes("instagram_trabalhos");
}

function linha(row: Record<string, unknown>): TrabalhoDePresenca | null {
  const id = typeof row.id === "string" ? row.id : null;
  const kind = KINDS_DO_TRABALHO.find((k) => k === row.kind);
  const status = STATUS_DO_TRABALHO.find((s) => s === row.status);
  if (!id || !kind || !status) return null;
  return {
    id,
    kind,
    status,
    titulo: typeof row.titulo === "string" ? row.titulo : "",
    corpo: typeof row.corpo === "string" ? row.corpo : "",
    contexto: obj(row.contexto),
    created_at: typeof row.created_at === "string" ? row.created_at : "",
  };
}

export async function listarTrabalhos(
  admin: SupabaseClient,
  organizationId: string,
): Promise<{ ok: true; itens: TrabalhoDePresenca[] } | { ok: false; ausente: boolean; detalhe: string }> {
  const { data, error } = await admin
    .from("instagram_trabalhos")
    .select("id, kind, status, titulo, corpo, contexto, created_at")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) {
    return { ok: false, ausente: tabelaAusente(error), detalhe: error.message };
  }
  return {
    ok: true,
    itens: (data ?? []).map((row) => linha(row as Record<string, unknown>)).filter((x) => x !== null),
  };
}

export function montarCorpo(input: {
  kind: KindDoTrabalho;
  corpo?: string;
  material?: string;
  colado?: string;
  nossos: Pick<PostLido, "legenda" | "comentarios" | "curtidas">[];
}): { titulo: string; corpo: string } | { erro: string } {
  if (input.kind === "concorrente") {
    const colado = (input.colado ?? "").trim();
    if (!colado) return { erro: "Cole o texto público do concorrente." };
    const brief = briefDeConcorrente({ nossos: input.nossos, colado });
    return { titulo: brief.titulo.slice(0, 140), corpo: brief.texto };
  }
  const escrito = (input.corpo ?? "").trim();
  const material = (input.material ?? "").trim();
  if (!escrito && !material) return { erro: "Escreva a legenda ou cole o material da empresa." };
  const nosso = [...input.nossos].sort(
    (a, b) => b.comentarios - a.comentarios || b.curtidas - a.curtidas,
  )[0];
  const corpo = escrito || rascunhoAPartirDoMaterial({ material, nosso: nosso ?? null });
  const titulo = (escrito || material).split("\n")[0]?.trim().slice(0, 140) || "Rascunho";
  return { titulo, corpo };
}

export async function criarTrabalho(
  admin: SupabaseClient,
  input: {
    organizationId: string;
    userId: string;
    kind: KindDoTrabalho;
    titulo: string;
    corpo: string;
    contexto: Record<string, unknown>;
  },
): Promise<{ ok: true; id: string } | { ok: false; ausente: boolean; detalhe: string }> {
  const { data, error } = await admin
    .from("instagram_trabalhos")
    .insert({
      organization_id: input.organizationId,
      kind: input.kind,
      status: "aberto",
      titulo: input.titulo,
      corpo: input.corpo,
      contexto: input.contexto,
      created_by_user_id: input.userId,
    })
    .select("id")
    .maybeSingle();
  if (error || !data) {
    return {
      ok: false,
      ausente: tabelaAusente(error),
      detalhe: error?.message ?? "sem id",
    };
  }
  return { ok: true, id: (data as { id: string }).id };
}

export async function buscarTrabalho(
  admin: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<TrabalhoDePresenca | null> {
  const { data } = await admin
    .from("instagram_trabalhos")
    .select("id, kind, status, titulo, corpo, contexto, created_at")
    .eq("organization_id", organizationId)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  return linha(data as Record<string, unknown>);
}

export async function decidirTrabalho(
  admin: SupabaseClient,
  input: { organizationId: string; id: string; status: "aprovado" | "recusado" },
): Promise<{ ok: true } | { ok: false; detalhe: string }> {
  const { data, error } = await admin
    .from("instagram_trabalhos")
    .update({ status: input.status, updated_at: new Date().toISOString() })
    .eq("organization_id", input.organizationId)
    .eq("id", input.id)
    .eq("status", "aberto")
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, detalhe: error.message };
  if (!data) return { ok: false, detalhe: "Só um rascunho aberto pode ser aprovado ou recusado." };
  return { ok: true };
}

export async function gravarDesfecho(
  admin: SupabaseClient,
  input: {
    organizationId: string;
    id: string;
    status: "publicado" | "falhou";
    contexto: Record<string, unknown>;
  },
): Promise<void> {
  await admin
    .from("instagram_trabalhos")
    .update({
      status: input.status,
      contexto: input.contexto,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", input.organizationId)
    .eq("id", input.id);
}
