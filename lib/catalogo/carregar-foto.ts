/**
 * Leitura tenant-scoped da foto oficial de um item ativo do catálogo.
 * Usado pela tool de envio de foto do agente (nunca aceita URL livre do LLM).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lerDoRepositorio, repositorioConfigurado } from "@/lib/arquivos/repositorio";
import { BUCKET_DO_CATALOGO, farejarFoto } from "@/lib/catalogo/imagem";
import { textoDoItem, type Disponibilidade, type KindDoCatalogo, type ModoDePreco } from "@/lib/catalogo/item";
import { catalogoLigado } from "@/lib/catalogo/modulos";

export interface FotoDeItemDoCatalogo {
  itemId: string;
  nome: string;
  legendaPadrao: string;
  buffer: Buffer;
  mime: string;
}

export async function carregarFotoDeItemDoCatalogo(
  admin: SupabaseClient,
  organizationId: string,
  itemId: string,
): Promise<
  | { ok: true; foto: FotoDeItemDoCatalogo }
  | { ok: false; motivo: "desligado" | "nao_encontrado" | "sem_foto" | "erro_leitura" }
> {
  const { data: org, error: orgErr } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  if (orgErr || !catalogoLigado(org?.settings)) {
    return { ok: false, motivo: "desligado" };
  }

  const { data, error } = await admin
    .from("catalog_items")
    .select("id, kind, name, description, unit, price_mode, price_cents, currency, image_path, availability")
    .eq("organization_id", organizationId)
    .eq("id", itemId)
    .eq("active", true)
    .maybeSingle();
  if (error || !data) {
    return { ok: false, motivo: "nao_encontrado" };
  }

  const row = data as Record<string, unknown>;
  const imagePath = typeof row.image_path === "string" ? row.image_path : null;
  if (!imagePath) {
    return { ok: false, motivo: "sem_foto" };
  }

  let bytes: Uint8Array | null = null;
  if (repositorioConfigurado()) {
    const doR2 = await lerDoRepositorio(organizationId, imagePath);
    if (doR2.ok) bytes = doR2.bytes;
  }

  if (!bytes) {
    const dl = await admin.storage.from(BUCKET_DO_CATALOGO).download(imagePath);
    if (!dl.error && dl.data) {
      bytes = new Uint8Array(await dl.data.arrayBuffer());
    }
  }

  if (!bytes || bytes.byteLength === 0) {
    return { ok: false, motivo: "erro_leitura" };
  }

  const sniffed = farejarFoto(bytes);
  const mime = sniffed?.mime ?? "image/jpeg";
  const kind = (row.kind as KindDoCatalogo) || "produto";
  const price_mode = (row.price_mode as ModoDePreco) || "sob_consulta";
  const price_cents =
    price_mode === "fixo" && typeof row.price_cents === "number" ? row.price_cents : null;

  const legendaPadrao = textoDoItem({
    name: String(row.name),
    kind,
    description: typeof row.description === "string" ? row.description : "",
    unit: typeof row.unit === "string" ? row.unit : null,
    price_mode,
    price_cents,
    currency: typeof row.currency === "string" ? row.currency : "BRL",
    availability: (row.availability as Disponibilidade) || "disponivel",
  });

  return {
    ok: true,
    foto: {
      itemId: String(row.id),
      nome: String(row.name),
      legendaPadrao,
      buffer: Buffer.from(bytes),
      mime,
    },
  };
}
