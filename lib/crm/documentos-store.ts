/**
 * Documentos da ficha. O byte vai para o R2. A linha só guarda o caminho.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  apagarDoRepositorio,
  chaveDoCrm,
  guardarNoRepositorio,
  lerDoRepositorio,
} from "@/lib/arquivos/repositorio";

import { arquivoAceito } from "./arquivo-da-ficha";
import { tabelaAusente } from "./ficha-store";

type Db = SupabaseClient;

export async function listarDocumentos(db: Db, organizationId: string, contactId: string) {
  const { data, error } = await db
    .from("contact_documents")
    .select("id, title, mime, byte_size, created_at")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .order("created_at", { ascending: false });
  if (error) return { ok: false as const, motivo: tabelaAusente(error) ? ("ausente" as const) : ("erro" as const) };
  return { ok: true as const, itens: data ?? [] };
}

export async function guardarDocumento(
  db: Db,
  organizationId: string,
  contactId: string,
  nome: string,
  bytes: Uint8Array,
  autorId: string | null,
) {
  const aceito = arquivoAceito(nome, bytes);
  if (!aceito.ok) return { ok: false as const, motivo: "invalido" as const, mensagem: aceito.motivo };
  const id = randomUUID();
  const key = chaveDoCrm(organizationId, `documentos/${contactId}`, `${id}.${aceito.ext}`);
  const subiu = await guardarNoRepositorio({
    organizationId,
    key,
    body: bytes,
    contentType: aceito.mime,
  });
  if (!subiu.ok) return { ok: false as const, motivo: subiu.motivo, mensagem: "Não deu para guardar o arquivo." };
  const titulo = nome.trim().slice(0, 180) || "Documento";
  const { data, error } = await db
    .from("contact_documents")
    .insert({
      id,
      organization_id: organizationId,
      contact_id: contactId,
      title: titulo,
      mime: aceito.mime,
      byte_size: bytes.byteLength,
      r2_key: key,
      created_by: autorId,
    })
    .select("id, title, mime, byte_size, created_at")
    .maybeSingle();
  if (error || !data) {
    await apagarDoRepositorio(organizationId, key);
    return { ok: false as const, motivo: "erro" as const, mensagem: "Não deu para registrar o documento." };
  }
  return { ok: true as const, item: data };
}

export async function baixarDocumento(
  db: Db,
  organizationId: string,
  contactId: string,
  documentoId: string,
) {
  const { data, error } = await db
    .from("contact_documents")
    .select("id, title, mime, r2_key")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .eq("id", documentoId)
    .maybeSingle();
  const row = data as { title: string; mime: string; r2_key: string | null } | null;
  if (error || !row?.r2_key) return { ok: false as const, motivo: "ausente" as const };
  const baixou = await lerDoRepositorio(organizationId, row.r2_key);
  if (!baixou.ok) return { ok: false as const, motivo: "ausente" as const };
  return { ok: true as const, bytes: baixou.bytes, title: row.title, mime: row.mime };
}

export async function apagarDocumento(
  db: Db,
  organizationId: string,
  contactId: string,
  documentoId: string,
) {
  const { data, error } = await db
    .from("contact_documents")
    .select("r2_key")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .eq("id", documentoId)
    .maybeSingle();
  if (error || !data) return { ok: false as const, motivo: "ausente" as const };
  const key = (data as { r2_key: string | null }).r2_key;
  if (key) {
    const saiu = await apagarDoRepositorio(organizationId, key);
    if (!saiu) return { ok: false as const, motivo: "erro" as const };
  }
  const { error: del } = await db
    .from("contact_documents")
    .delete()
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .eq("id", documentoId);
  if (del) return { ok: false as const, motivo: "erro" as const };
  return { ok: true as const };
}

export async function apagarArquivosDoContato(
  db: Db,
  organizationId: string,
  contactId: string,
): Promise<void> {
  const chaves: string[] = [];
  const docs = await db
    .from("contact_documents")
    .select("r2_key")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId);
  if (docs.error) {
    if (tabelaAusente(docs.error)) return;
    throw new Error("arquivos da ficha ilegíveis");
  }
  for (const row of docs.data ?? []) {
    const key = (row as { r2_key?: string | null }).r2_key;
    if (key) chaves.push(key);
  }
  const propostas = await db
    .from("contact_proposals")
    .select("arquivo_docx_key, arquivo_pdf_key")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId);
  if (propostas.error) {
    if (!tabelaAusente(propostas.error)) throw new Error("propostas da ficha ilegíveis");
  } else {
    for (const row of propostas.data ?? []) {
      const item = row as { arquivo_docx_key?: string | null; arquivo_pdf_key?: string | null };
      if (item.arquivo_docx_key) chaves.push(item.arquivo_docx_key);
      if (item.arquivo_pdf_key) chaves.push(item.arquivo_pdf_key);
    }
  }
  for (const key of chaves) {
    const saiu = await apagarDoRepositorio(organizationId, key);
    if (!saiu) throw new Error("arquivo da ficha não saiu do repositório");
  }
}
