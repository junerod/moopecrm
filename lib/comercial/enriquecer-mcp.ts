/**
 * Enriquece leituras MCP com o cruzamento lead → tenant.
 * Sem o gate da conta comercial, devolve o payload intacto e não lê organizations.
 */
import type { McpContext } from "@/lib/mcp/types";

import { carregarDiretorioDeClientesMoope } from "./diretorio-de-clientes";
import { podeCruzarClientesMoope } from "./gate-conta-comercial";
import {
  documentosDeCampos,
  extrairDocumentosDeTexto,
  identificarClienteMoope,
  type ResultadoClienteMoope,
  type SinaisDoLeadComercial,
  type StatusClienteMoope,
  type TenantClienteMoope,
} from "./lead-virou-cliente";

const TETO_CONTAGEM = 500;

type ContatoFicha = {
  id: string;
  name: string | null;
  display_name: string | null;
  email: string | null;
  phone_number: string | null;
  cpf_hash: string | null;
  source_metadata: Record<string, unknown> | null;
};

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function vinculosDeMeta(meta: unknown): string[] {
  if (!meta || typeof meta !== "object") return [];
  const m = meta as Record<string, unknown>;
  const saida: string[] = [];
  for (const chave of ["partner_tenant_id", "moope_tenant_id", "organization_id", "tenant_id"]) {
    const v = texto(m[chave]);
    if (v) saida.push(v);
  }
  return saida;
}

export function sinaisDoLeadEContato(
  lead: Record<string, unknown> | null,
  contato: ContatoFicha | null,
): SinaisDoLeadComercial {
  const nomes: string[] = [];
  const emails: string[] = [];
  const telefones: string[] = [];
  const documentos: string[] = [];
  const hashesDocumento: string[] = [];
  const vinculos: string[] = [];

  if (lead) {
    const title = texto(lead.title);
    const description = texto(lead.description);
    if (title) nomes.push(title);
    if (description) documentos.push(...extrairDocumentosDeTexto(description));
    documentos.push(...documentosDeCampos(lead.custom_fields));
    vinculos.push(...vinculosDeMeta(lead.source_metadata));
  }
  if (contato) {
    const nome = texto(contato.display_name) ?? texto(contato.name);
    if (nome) nomes.push(nome);
    if (contato.email) emails.push(contato.email);
    if (contato.phone_number) telefones.push(contato.phone_number);
    if (contato.cpf_hash) hashesDocumento.push(contato.cpf_hash);
    vinculos.push(...vinculosDeMeta(contato.source_metadata));
  }

  return { nomes, emails, telefones, documentos, hashesDocumento, vinculos };
}

async function diretorioOuFalha(
  ctx: McpContext,
): Promise<{ ok: true; diretorio: TenantClienteMoope[] } | { ok: false }> {
  try {
    const diretorio = await carregarDiretorioDeClientesMoope(ctx.supabase, ctx.organizationId);
    return { ok: true, diretorio };
  } catch {
    return { ok: false };
  }
}

async function fichasDosContatos(
  ctx: McpContext,
  ids: string[],
): Promise<Map<string, ContatoFicha>> {
  const mapa = new Map<string, ContatoFicha>();
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return mapa;
  const { data } = await ctx.supabase
    .from("contacts")
    .select("id, name, display_name, email, phone_number, cpf_hash, source_metadata")
    .eq("organization_id", ctx.organizationId)
    .in("id", unique);
  for (const row of (data ?? []) as ContatoFicha[]) {
    mapa.set(row.id, row);
  }
  return mapa;
}

function blocoPublico(
  lead: Record<string, unknown>,
  contato: ContatoFicha | null,
  resultado: ResultadoClienteMoope,
): Record<string, unknown> {
  return {
    ...lead,
    contact_name: contato ? (contato.display_name ?? contato.name) : (lead.contact_name ?? null),
    contact_phone: contato?.phone_number ?? null,
    contact_email: contato?.email ?? null,
    cliente_moope: resultado,
  };
}

export async function enriquecerLeadsComClienteMoope(
  ctx: McpContext,
  leads: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  if (leads.length === 0) return leads;
  if (!(await podeCruzarClientesMoope(ctx))) return leads;

  const carga = await diretorioOuFalha(ctx);
  const fichas = await fichasDosContatos(
    ctx,
    leads.map((l) => (typeof l.contact_id === "string" ? l.contact_id : "")),
  );

  return leads.map((lead) => {
    const contato =
      typeof lead.contact_id === "string" ? (fichas.get(lead.contact_id) ?? null) : null;
    if (!carga.ok) {
      return blocoPublico(lead, contato, {
        cliente_moope: "indisponivel",
        criterio: null,
        tenant: null,
        sinais_usados: [],
      });
    }
    return blocoPublico(lead, contato, identificarClienteMoope(sinaisDoLeadEContato(lead, contato), carga.diretorio));
  });
}

export async function enriquecerContatosComClienteMoope(
  ctx: McpContext,
  contatos: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  if (contatos.length === 0) return contatos;
  if (!(await podeCruzarClientesMoope(ctx))) return contatos;

  const carga = await diretorioOuFalha(ctx);
  const fichas = await fichasDosContatos(
    ctx,
    contatos.map((c) => (typeof c.id === "string" ? c.id : "")),
  );

  return contatos.map((c) => {
    const ficha = typeof c.id === "string" ? (fichas.get(c.id) ?? null) : null;
    if (!carga.ok) {
      return {
        ...c,
        cliente_moope: {
          cliente_moope: "indisponivel",
          criterio: null,
          tenant: null,
          sinais_usados: [],
        } satisfies ResultadoClienteMoope,
      };
    }
    return {
      ...c,
      cliente_moope: identificarClienteMoope(sinaisDoLeadEContato(null, ficha), carga.diretorio),
    };
  });
}

export async function filtrarLeadsPorClienteMoope(
  ctx: McpContext,
  leads: Array<Record<string, unknown>>,
  filtro: StatusClienteMoope | undefined,
): Promise<Array<Record<string, unknown>>> {
  const enriquecidos = await enriquecerLeadsComClienteMoope(ctx, leads);
  if (!filtro) return enriquecidos;
  if (!(await podeCruzarClientesMoope(ctx))) return enriquecidos;
  return enriquecidos.filter((l) => {
    const bloco = l.cliente_moope as ResultadoClienteMoope | undefined;
    return bloco?.cliente_moope === filtro;
  });
}

export async function contarLeadsPorClienteMoope(ctx: McpContext): Promise<{
  confirmado: number;
  possivel: number;
  ambiguo: number;
  nao: number;
  indisponivel: number;
  amostra: number;
  teto: boolean;
} | null> {
  if (!(await podeCruzarClientesMoope(ctx))) return null;

  const { data } = await ctx.supabase
    .from("crm_leads")
    .select("id, title, description, custom_fields, source_metadata, contact_id, status")
    .eq("organization_id", ctx.organizationId)
    .eq("status", "open")
    .limit(TETO_CONTAGEM + 1);

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const teto = rows.length > TETO_CONTAGEM;
  const pagina = teto ? rows.slice(0, TETO_CONTAGEM) : rows;
  const enriquecidos = await enriquecerLeadsComClienteMoope(ctx, pagina);

  const contagem = {
    confirmado: 0,
    possivel: 0,
    ambiguo: 0,
    nao: 0,
    indisponivel: 0,
    amostra: enriquecidos.length,
    teto,
  };
  for (const lead of enriquecidos) {
    const status = (lead.cliente_moope as ResultadoClienteMoope | undefined)?.cliente_moope ?? "nao";
    contagem[status] += 1;
  }
  return contagem;
}

export async function identificarAlvoComercial(
  ctx: McpContext,
  input: {
    lead_id?: string;
    contact_id?: string;
    nome?: string;
    telefone?: string;
    email?: string;
    cnpj?: string;
  },
): Promise<ResultadoClienteMoope | { recusado: true; motivo: string }> {
  if (!(await podeCruzarClientesMoope(ctx))) {
    return { recusado: true, motivo: "esta consulta só vale na conta comercial da instalação." };
  }

  let lead: Record<string, unknown> | null = null;
  let contato: ContatoFicha | null = null;

  if (input.lead_id) {
    const { data } = await ctx.supabase
      .from("crm_leads")
      .select("id, title, description, custom_fields, source_metadata, contact_id, organization_id")
      .eq("organization_id", ctx.organizationId)
      .eq("id", input.lead_id)
      .maybeSingle();
    if (!data) return { recusado: true, motivo: "oportunidade não encontrada nesta conta." };
    lead = data as Record<string, unknown>;
    if (typeof lead.contact_id === "string") {
      const fichas = await fichasDosContatos(ctx, [lead.contact_id]);
      contato = fichas.get(lead.contact_id) ?? null;
    }
  } else if (input.contact_id) {
    const fichas = await fichasDosContatos(ctx, [input.contact_id]);
    contato = fichas.get(input.contact_id) ?? null;
    if (!contato) return { recusado: true, motivo: "contato não encontrado nesta conta." };
  }

  const sinais = sinaisDoLeadEContato(lead, contato);
  if (input.nome) sinais.nomes.push(input.nome);
  if (input.telefone) sinais.telefones.push(input.telefone);
  if (input.email) sinais.emails.push(input.email);
  if (input.cnpj) sinais.documentos.push(input.cnpj);

  const carga = await diretorioOuFalha(ctx);
  if (!carga.ok) {
    return {
      cliente_moope: "indisponivel",
      criterio: null,
      tenant: null,
      sinais_usados: [],
    };
  }
  return identificarClienteMoope(sinais, carga.diretorio);
}
