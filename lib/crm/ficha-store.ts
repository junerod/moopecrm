/**
 * Leitura e gravação da ficha. O organization_id chega do JWT, nunca do body.
 * Service role passa por cima da RLS, então todo predicado repete a empresa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { substituirItensDaProposta } from "@/lib/catalogo/store";

import {
  enderecosSchema,
  montarProposta,
  soDigitosCep,
  type EnderecoDaFicha,
  type PapelDeEndereco,
  type StatusDaProposta,
} from "./ficha";

type Db = SupabaseClient;

export function tabelaAusente(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = error.message ?? "";
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST205" ||
    msg.includes("contact_addresses") ||
    msg.includes("proposal_templates") ||
    msg.includes("contact_proposals") ||
    msg.includes("qualificado")
  );
}

async function contatoDaEmpresa(
  db: Db,
  organizationId: string,
  contactId: string,
): Promise<"ok" | "ausente" | "anonimo" | "erro"> {
  const { data, error } = await db
    .from("contacts")
    .select("id, is_anonymized")
    .eq("id", contactId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) return tabelaAusente(error) ? "ausente" : "erro";
  if (!data) return "ausente";
  if ((data as { is_anonymized?: boolean }).is_anonymized) return "anonimo";
  return "ok";
}

function linha(row: Record<string, unknown>): EnderecoDaFicha {
  return {
    papel: row.papel as PapelDeEndereco,
    mesmo_que: (row.mesmo_que as PapelDeEndereco | null) ?? null,
    cep: (row.cep as string | null) ?? undefined,
    logradouro: (row.logradouro as string | null) ?? undefined,
    numero: (row.numero as string | null) ?? undefined,
    complemento: (row.complemento as string | null) ?? undefined,
    bairro: (row.bairro as string | null) ?? undefined,
    cidade: (row.cidade as string | null) ?? undefined,
    uf: (row.uf as string | null) ?? undefined,
  };
}

export async function listarEnderecos(db: Db, organizationId: string, contactId: string) {
  const dono = await contatoDaEmpresa(db, organizationId, contactId);
  if (dono === "anonimo") return { ok: true as const, itens: [] };
  if (dono !== "ok") return { ok: false as const, motivo: dono };
  const { data, error } = await db
    .from("contact_addresses")
    .select("papel, mesmo_que, cep, logradouro, numero, complemento, bairro, cidade, uf")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId);
  if (error) return { ok: false as const, motivo: tabelaAusente(error) ? "ausente" : "erro" };
  return { ok: true as const, itens: ((data ?? []) as Record<string, unknown>[]).map(linha) };
}

export async function gravarEnderecos(
  db: Db,
  organizationId: string,
  contactId: string,
  bruto: unknown,
) {
  const parsed = enderecosSchema.safeParse(bruto);
  if (!parsed.success) return { ok: false as const, motivo: "invalido" as const };
  const dono = await contatoDaEmpresa(db, organizationId, contactId);
  if (dono !== "ok") return { ok: false as const, motivo: dono };
  const { error: delErr } = await db
    .from("contact_addresses")
    .delete()
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId);
  if (delErr) return { ok: false as const, motivo: tabelaAusente(delErr) ? "ausente" : "erro" };
  if (parsed.data.itens.length === 0) return { ok: true as const, itens: [] };
  const agora = new Date().toISOString();
  const rows = parsed.data.itens.map((item) => ({
    organization_id: organizationId,
    contact_id: contactId,
    papel: item.papel,
    mesmo_que: item.mesmo_que ?? null,
    cep: item.cep ? soDigitosCep(item.cep) || null : null,
    logradouro: item.mesmo_que ? null : (item.logradouro ?? null),
    numero: item.mesmo_que ? null : (item.numero ?? null),
    complemento: item.mesmo_que ? null : (item.complemento ?? null),
    bairro: item.mesmo_que ? null : (item.bairro ?? null),
    cidade: item.mesmo_que ? null : (item.cidade ?? null),
    uf: item.mesmo_que ? null : (item.uf ? item.uf.toUpperCase() : null),
    updated_at: agora,
  }));
  const { error } = await db.from("contact_addresses").insert(rows);
  if (error) return { ok: false as const, motivo: "erro" as const };
  return { ok: true as const, itens: parsed.data.itens };
}

export async function listarModelos(db: Db, organizationId: string) {
  const cheio = await db
    .from("proposal_templates")
    .select("id, nome, corpo, updated_at, origem, escopo, arquivo_key")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });
  if (cheio.error && cheio.error.code === "42703") {
    const antigo = await db
      .from("proposal_templates")
      .select("id, nome, corpo, updated_at")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });
    if (antigo.error) return { ok: false as const, motivo: tabelaAusente(antigo.error) ? "ausente" : "erro" };
    return { ok: true as const, itens: antigo.data ?? [] };
  }
  if (cheio.error) return { ok: false as const, motivo: tabelaAusente(cheio.error) ? "ausente" : "erro" };
  const itens = ((cheio.data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: row.id,
    nome: row.nome,
    corpo: row.corpo,
    updated_at: row.updated_at,
    origem: row.origem ?? "texto",
    escopo: row.escopo ?? "geral",
    tem_arquivo: Boolean(row.arquivo_key),
  }));
  return { ok: true as const, itens };
}

export async function criarModelo(
  db: Db,
  organizationId: string,
  nome: string,
  corpo: string,
) {
  const { data, error } = await db
    .from("proposal_templates")
    .insert({ organization_id: organizationId, nome, corpo })
    .select("id, nome, corpo")
    .maybeSingle();
  if (error || !data) return { ok: false as const, motivo: tabelaAusente(error) ? "ausente" : "erro" };
  return { ok: true as const, item: data };
}

export async function apagarModelo(db: Db, organizationId: string, id: string) {
  const { error } = await db
    .from("proposal_templates")
    .delete()
    .eq("organization_id", organizationId)
    .eq("id", id);
  if (error) return { ok: false as const, motivo: tabelaAusente(error) ? "ausente" : "erro" };
  return { ok: true as const };
}

export async function listarPropostas(db: Db, organizationId: string, contactId: string) {
  const dono = await contatoDaEmpresa(db, organizationId, contactId);
  if (dono === "anonimo") return { ok: true as const, itens: [] };
  if (dono !== "ok") return { ok: false as const, motivo: dono };
  const { data, error } = await db
    .from("contact_proposals")
    .select("id, titulo, corpo, status, template_id, updated_at, arquivo_docx_key, arquivo_pdf_key")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .order("created_at", { ascending: false });
  if (error && error.code === "42703") {
    const antigo = await db
      .from("contact_proposals")
      .select("id, titulo, corpo, status, template_id, updated_at")
      .eq("organization_id", organizationId)
      .eq("contact_id", contactId)
      .order("created_at", { ascending: false });
    if (antigo.error) return { ok: false as const, motivo: tabelaAusente(antigo.error) ? "ausente" : "erro" };
    return { ok: true as const, itens: antigo.data ?? [] };
  }
  if (error) return { ok: false as const, motivo: tabelaAusente(error) ? "ausente" : "erro" };
  const itens = ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: row.id,
    titulo: row.titulo,
    corpo: row.corpo,
    status: row.status,
    template_id: row.template_id,
    updated_at: row.updated_at,
    tem_pdf: Boolean(row.arquivo_pdf_key),
    tem_docx: Boolean(row.arquivo_docx_key),
  }));
  return { ok: true as const, itens };
}

export async function criarProposta(
  db: Db,
  organizationId: string,
  contactId: string,
  input: {
    templateId?: string | null;
    titulo?: string;
    corpo?: string;
    pessoa: { nome?: string | null; telefone?: string | null; email?: string | null };
    itens?: { catalog_item_id: string; quantity: number }[];
  },
) {
  const dono = await contatoDaEmpresa(db, organizationId, contactId);
  if (dono !== "ok") return { ok: false as const, motivo: dono };
  let corpo = input.corpo ?? "";
  let titulo = input.titulo;
  if (input.templateId) {
    const { data: modelo, error } = await db
      .from("proposal_templates")
      .select("id, nome, corpo")
      .eq("organization_id", organizationId)
      .eq("id", input.templateId)
      .maybeSingle();
    if (error || !modelo) return { ok: false as const, motivo: "modelo" as const };
    if (!corpo.trim()) {
      const enderecos = await listarEnderecos(db, organizationId, contactId);
      corpo = montarProposta(
        (modelo as { corpo: string }).corpo,
        input.pessoa,
        enderecos.ok ? enderecos.itens : [],
      );
    }
    titulo = titulo || (modelo as { nome: string }).nome;
  }
  const { data, error } = await db
    .from("contact_proposals")
    .insert({
      organization_id: organizationId,
      contact_id: contactId,
      template_id: input.templateId ?? null,
      titulo: titulo ?? null,
      corpo,
      status: "rascunho",
    })
    .select("id, titulo, corpo, status")
    .maybeSingle();
  if (error || !data) return { ok: false as const, motivo: "erro" as const };
  if (input.itens && input.itens.length > 0) {
    const linhas = await substituirItensDaProposta(
      db,
      organizationId,
      (data as { id: string }).id,
      input.itens,
    );
    if (!linhas.ok) return { ok: false as const, motivo: "erro" as const };
  }
  return { ok: true as const, item: data };
}

export async function atualizarProposta(
  db: Db,
  organizationId: string,
  contactId: string,
  propostaId: string,
  input: {
    titulo?: string;
    corpo?: string;
    status?: StatusDaProposta;
    itens?: { catalog_item_id: string; quantity: number }[];
  },
) {
  if (input.itens) {
    const { data: atual } = await db
      .from("contact_proposals")
      .select("status")
      .eq("organization_id", organizationId)
      .eq("contact_id", contactId)
      .eq("id", propostaId)
      .maybeSingle();
    const statusAtual = (atual as { status?: string } | null)?.status;
    const congela =
      statusAtual === "enviada" ||
      statusAtual === "recusada" ||
      input.status === "enviada" ||
      input.status === "recusada";
    if (!congela) {
      const linhas = await substituirItensDaProposta(db, organizationId, propostaId, input.itens);
      if (!linhas.ok) return { ok: false as const, motivo: "erro" as const };
    }
  }
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.titulo !== undefined) patch.titulo = input.titulo;
  if (input.corpo !== undefined) patch.corpo = input.corpo;
  if (input.status !== undefined) patch.status = input.status;
  const { data, error } = await db
    .from("contact_proposals")
    .update(patch)
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .eq("id", propostaId)
    .select("id, titulo, corpo, status")
    .maybeSingle();
  if (error) return { ok: false as const, motivo: tabelaAusente(error) ? "ausente" : "erro" };
  if (!data) return { ok: false as const, motivo: "ausente" as const };
  return { ok: true as const, item: data };
}
