/**
 * Leitura e gravação do catálogo. organization_id vem do JWT, nunca do body.
 * Service role passa por cima da RLS, então todo predicado repete a empresa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { catalogoLigado, diagnosticoLigado } from "./modulos";
import {
  textoDoItem,
  type Disponibilidade,
  type ItemDeCatalogo,
  type ItemDeCatalogoInput,
  type KindDoCatalogo,
  type LinhaCongelada,
  type ModoDePreco,
} from "./item";

type Db = SupabaseClient;

export function tabelaDeCatalogoAusente(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = error.message ?? "";
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST205" ||
    msg.includes("catalog_items") ||
    msg.includes("contact_proposal_items")
  );
}

function linha(row: Record<string, unknown>): ItemDeCatalogo {
  return {
    id: String(row.id),
    kind: row.kind as KindDoCatalogo,
    name: String(row.name),
    description: typeof row.description === "string" ? row.description : "",
    unit: typeof row.unit === "string" ? row.unit : null,
    price_mode: row.price_mode as ModoDePreco,
    price_cents: typeof row.price_cents === "number" ? row.price_cents : null,
    currency: typeof row.currency === "string" ? row.currency : "BRL",
    image_path: typeof row.image_path === "string" ? row.image_path : null,
    active: row.active !== false,
    availability: (row.availability as Disponibilidade) || "disponivel",
  };
}

const COLUNAS =
  "id, kind, name, description, unit, price_mode, price_cents, currency, image_path, active, availability";

export async function lerModulos(
  db: Db,
  organizationId: string,
): Promise<{ catalogo: boolean; diagnostico: boolean }> {
  const { data, error } = await db
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (error) return { catalogo: false, diagnostico: false };
  return {
    catalogo: catalogoLigado(data?.settings),
    diagnostico: diagnosticoLigado(data?.settings),
  };
}

export async function lerModulo(db: Db, organizationId: string): Promise<boolean> {
  return (await lerModulos(db, organizationId)).catalogo;
}

export async function gravarInterruptor(
  db: Db,
  organizationId: string,
  chave: "catalogo" | "diagnostico",
  ligado: boolean,
): Promise<boolean> {
  const { data, error } = await db
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (error || !data) return false;
  const atuais = (data.settings as Record<string, unknown> | null) ?? {};
  const modulos =
    atuais.modulos && typeof atuais.modulos === "object"
      ? { ...(atuais.modulos as Record<string, unknown>) }
      : {};
  modulos[chave] = ligado;
  const { error: upd } = await db
    .from("organizations")
    .update({ settings: { ...atuais, modulos } })
    .eq("id", organizationId);
  return !upd;
}

export async function gravarModulo(db: Db, organizationId: string, ligado: boolean): Promise<boolean> {
  return gravarInterruptor(db, organizationId, "catalogo", ligado);
}

export async function listarItens(db: Db, organizationId: string) {
  const ligado = await lerModulo(db, organizationId);
  if (!ligado) return { ok: true as const, ligado: false, itens: [] as ItemDeCatalogo[] };
  const { data, error } = await db
    .from("catalog_items")
    .select(COLUNAS)
    .eq("organization_id", organizationId)
    .order("position", { ascending: true })
    .order("name", { ascending: true });
  if (error) {
    return { ok: false as const, motivo: tabelaDeCatalogoAusente(error) ? ("ausente" as const) : ("erro" as const) };
  }
  return {
    ok: true as const,
    ligado: true,
    itens: (data ?? []).map((row) => linha(row as Record<string, unknown>)),
  };
}

export async function criarItem(db: Db, organizationId: string, input: ItemDeCatalogoInput) {
  if (!(await lerModulo(db, organizationId))) return { ok: false as const, motivo: "desligado" as const };
  const { data, error } = await db
    .from("catalog_items")
    .insert({
      organization_id: organizationId,
      kind: input.kind,
      name: input.name,
      description: input.description ?? "",
      unit: input.unit ?? null,
      price_mode: input.price_mode,
      price_cents: input.price_mode === "sob_consulta" ? null : input.price_cents,
      currency: input.currency ?? "BRL",
      active: input.active,
      availability: input.availability ?? "disponivel",
      updated_at: new Date().toISOString(),
    })
    .select(COLUNAS)
    .maybeSingle();
  if (error || !data) {
    return { ok: false as const, motivo: tabelaDeCatalogoAusente(error) ? ("ausente" as const) : ("erro" as const) };
  }
  return { ok: true as const, item: linha(data as Record<string, unknown>) };
}

export async function atualizarItem(
  db: Db,
  organizationId: string,
  itemId: string,
  input: ItemDeCatalogoInput,
) {
  if (!(await lerModulo(db, organizationId))) return { ok: false as const, motivo: "desligado" as const };
  const { data, error } = await db
    .from("catalog_items")
    .update({
      kind: input.kind,
      name: input.name,
      description: input.description ?? "",
      unit: input.unit ?? null,
      price_mode: input.price_mode,
      price_cents: input.price_mode === "sob_consulta" ? null : input.price_cents,
      currency: input.currency ?? "BRL",
      active: input.active,
      availability: input.availability ?? "disponivel",
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .select(COLUNAS)
    .maybeSingle();
  if (error) {
    return { ok: false as const, motivo: tabelaDeCatalogoAusente(error) ? ("ausente" as const) : ("erro" as const) };
  }
  if (!data) return { ok: false as const, motivo: "ausente" as const };
  return { ok: true as const, item: linha(data as Record<string, unknown>) };
}

export async function apagarItem(db: Db, organizationId: string, itemId: string) {
  if (!(await lerModulo(db, organizationId))) return { ok: false as const, motivo: "desligado" as const };
  const { data, error } = await db
    .from("catalog_items")
    .delete()
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false as const, motivo: "erro" as const };
  if (!data) return { ok: false as const, motivo: "ausente" as const };
  return { ok: true as const };
}

export async function textoDoItemParaEnvio(
  db: Db,
  organizationId: string,
  itemId: string,
): Promise<string | null> {
  if (!(await lerModulo(db, organizationId))) return null;
  const { data, error } = await db
    .from("catalog_items")
    .select(COLUNAS)
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .eq("active", true)
    .maybeSingle();
  if (error || !data) return null;
  return textoDoItem(linha(data as Record<string, unknown>));
}

/**
 * Copia nome e valor agora. Item de outra empresa, inativo ou sumido não entra.
 * Módulo desligado não grava linha — a proposta de texto continua.
 */
export async function substituirItensDaProposta(
  db: Db,
  organizationId: string,
  proposalId: string,
  linhas: LinhaCongelada[],
): Promise<{ ok: true; gravou: boolean } | { ok: false; motivo: "erro" }> {
  if (!(await lerModulo(db, organizationId))) return { ok: true, gravou: false };
  const ids = [...new Set(linhas.map((l) => l.catalog_item_id))];
  const porId = new Map<string, ItemDeCatalogo>();
  if (ids.length > 0) {
    const { data, error } = await db
      .from("catalog_items")
      .select(COLUNAS)
      .eq("organization_id", organizationId)
      .eq("active", true)
      .in("id", ids);
    if (error) return { ok: false, motivo: "erro" };
    for (const row of data ?? []) {
      const item = linha(row as Record<string, unknown>);
      porId.set(item.id, item);
    }
  }
  const { error: apagou } = await db
    .from("contact_proposal_items")
    .delete()
    .eq("organization_id", organizationId)
    .eq("proposal_id", proposalId);
  if (apagou) return { ok: false, motivo: "erro" };
  const rows = linhas.flatMap((linhaPedida, index) => {
    const item = porId.get(linhaPedida.catalog_item_id);
    if (!item) return [];
    return [
      {
        organization_id: organizationId,
        proposal_id: proposalId,
        catalog_item_id: item.id,
        name: item.name,
        kind: item.kind,
        unit: item.unit,
        price_mode: item.price_mode,
        price_cents: item.price_mode === "sob_consulta" ? null : item.price_cents,
        currency: item.currency,
        availability: item.availability,
        quantity: linhaPedida.quantity,
        position: index,
      },
    ];
  });
  if (rows.length === 0) return { ok: true, gravou: true };
  const { error } = await db.from("contact_proposal_items").insert(rows);
  if (error) return { ok: false, motivo: "erro" };
  return { ok: true, gravou: true };
}
