/**
 * Cruza um lead/contato do funil comercial com o cadastro de tenants.
 *
 * Confirmado só com chave forte (CNPJ, e-mail, telefone, vínculo).
 * Nome único vira `possivel`. Nome duplicado vira `ambiguo` — não chuta.
 */

import { phoneLookupVariants, samePhone } from "@/lib/channels/phone-variants";
import { hashCpf, normalizeCpf } from "@/lib/contacts/cpf";

export const STATUS_CLIENTE_MOOPE = [
  "confirmado",
  "possivel",
  "ambiguo",
  "nao",
  "indisponivel",
] as const;

export type StatusClienteMoope = (typeof STATUS_CLIENTE_MOOPE)[number];

export const CRITERIOS_CLIENTE_MOOPE = ["cnpj", "email", "telefone", "vinculo", "nome"] as const;

export type CriterioClienteMoope = (typeof CRITERIOS_CLIENTE_MOOPE)[number];

export interface TenantClienteMoope {
  id: string;
  display_name: string;
  legal_name: string | null;
  cnpj: string | null;
  status: string;
  emails: string[];
  telefones: string[];
  partner_tenant_id: string | null;
}

export interface SinaisDoLeadComercial {
  nomes: string[];
  emails: string[];
  telefones: string[];
  documentos: string[];
  hashesDocumento: string[];
  vinculos: string[];
}

export interface TenantResumoMoope {
  id: string;
  display_name: string;
  status: string;
}

export interface ResultadoClienteMoope {
  cliente_moope: StatusClienteMoope;
  criterio: CriterioClienteMoope | null;
  tenant: TenantResumoMoope | null;
  sinais_usados: string[];
}

const NOME_MINIMO = 4;

export function soDigitos(valor: string | null | undefined): string {
  return (valor ?? "").replace(/\D/g, "");
}

export function documentoNormalizado(valor: string | null | undefined): string | null {
  const d = soDigitos(valor);
  if (d.length === 11 || d.length === 14) return d;
  return null;
}

export function emailNormalizado(valor: string | null | undefined): string | null {
  const e = (valor ?? "").trim().toLowerCase();
  if (!e || !e.includes("@")) return null;
  return e;
}

export function nomeNormalizado(valor: string | null | undefined): string | null {
  const n = (valor ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (n.length < NOME_MINIMO) return null;
  return n;
}

export function extrairDocumentosDeTexto(texto: string | null | undefined): string[] {
  if (!texto) return [];
  const achados = new Set<string>();
  const bruto = texto.match(/\d[\d.\-\/]{9,18}\d/g) ?? [];
  for (const trecho of bruto) {
    const doc = documentoNormalizado(trecho);
    if (doc) achados.add(doc);
  }
  const so = soDigitos(texto);
  const direto = documentoNormalizado(so);
  if (direto && so.length === direto.length) achados.add(direto);
  return [...achados];
}

export function documentosDeCampos(valor: unknown, chave = ""): string[] {
  const saida: string[] = [];
  if (typeof valor === "string") {
    const chaveDoc = /cnpj|cpf|documento/i.test(chave);
    if (chaveDoc) {
      const doc = documentoNormalizado(valor);
      if (doc) saida.push(doc);
    } else {
      saida.push(...extrairDocumentosDeTexto(valor));
    }
    return saida;
  }
  if (Array.isArray(valor)) {
    for (const item of valor) saida.push(...documentosDeCampos(item, chave));
    return saida;
  }
  if (valor && typeof valor === "object") {
    for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
      saida.push(...documentosDeCampos(v, k));
    }
  }
  return saida;
}

function resumo(t: TenantClienteMoope): TenantResumoMoope {
  return { id: t.id, display_name: t.display_name, status: t.status };
}

function unicos(ids: string[]): string[] {
  return [...new Set(ids)];
}

function resultado(
  status: StatusClienteMoope,
  criterio: CriterioClienteMoope | null,
  tenant: TenantClienteMoope | null,
  sinais: string[],
): ResultadoClienteMoope {
  return {
    cliente_moope: status,
    criterio,
    tenant: tenant ? resumo(tenant) : null,
    sinais_usados: sinais,
  };
}

function tenantsPorDocumento(
  diretorio: TenantClienteMoope[],
  documentos: string[],
  hashes: string[],
): TenantClienteMoope[] {
  const docs = new Set(documentos.map((d) => documentoNormalizado(d)).filter((d): d is string => Boolean(d)));
  const hashSet = new Set(hashes.filter(Boolean));
  if (docs.size === 0 && hashSet.size === 0) return [];
  return diretorio.filter((t) => {
    const doc = documentoNormalizado(t.cnpj);
    if (doc && docs.has(doc)) return true;
    if (doc && hashSet.has(hashCpf(doc))) return true;
    return false;
  });
}

function tenantsPorEmail(diretorio: TenantClienteMoope[], emails: string[]): TenantClienteMoope[] {
  const set = new Set(emails.map(emailNormalizado).filter((e): e is string => Boolean(e)));
  if (set.size === 0) return [];
  return diretorio.filter((t) => t.emails.some((e) => set.has(emailNormalizado(e) ?? "")));
}

function tenantsPorTelefone(diretorio: TenantClienteMoope[], telefones: string[]): TenantClienteMoope[] {
  const pedidos = telefones.filter((t) => soDigitos(t).length >= 10);
  if (pedidos.length === 0) return [];
  return diretorio.filter((t) =>
    t.telefones.some((tel) => pedidos.some((p) => samePhone(tel, p) || variantesCruzam(tel, p))),
  );
}

function variantesCruzam(a: string, b: string): boolean {
  const va = new Set(phoneLookupVariants(a));
  return phoneLookupVariants(b).some((v) => va.has(v));
}

function tenantsPorVinculo(diretorio: TenantClienteMoope[], vinculos: string[]): TenantClienteMoope[] {
  const set = new Set(vinculos.map((v) => v.trim()).filter(Boolean));
  if (set.size === 0) return [];
  return diretorio.filter(
    (t) => set.has(t.id) || (t.partner_tenant_id != null && set.has(t.partner_tenant_id)),
  );
}

function tenantsPorNome(diretorio: TenantClienteMoope[], nomes: string[]): TenantClienteMoope[] {
  const set = new Set(nomes.map(nomeNormalizado).filter((n): n is string => Boolean(n)));
  if (set.size === 0) return [];
  return diretorio.filter((t) => {
    const candidatos = [nomeNormalizado(t.display_name), nomeNormalizado(t.legal_name)];
    return candidatos.some((c) => c != null && set.has(c));
  });
}

function decidirForte(
  hits: TenantClienteMoope[],
  criterio: CriterioClienteMoope,
  sinais: string[],
): ResultadoClienteMoope | null {
  const ids = unicos(hits.map((h) => h.id));
  if (ids.length === 1) return resultado("confirmado", criterio, hits[0]!, sinais);
  if (ids.length > 1) return resultado("ambiguo", criterio, null, sinais);
  return null;
}

export function sinaisUsados(sinais: SinaisDoLeadComercial): string[] {
  const usados: string[] = [];
  if (sinais.documentos.length > 0 || sinais.hashesDocumento.length > 0) usados.push("cnpj");
  if (sinais.emails.length > 0) usados.push("email");
  if (sinais.telefones.length > 0) usados.push("telefone");
  if (sinais.vinculos.length > 0) usados.push("vinculo");
  if (sinais.nomes.length > 0) usados.push("nome");
  return usados;
}

export function identificarClienteMoope(
  sinais: SinaisDoLeadComercial,
  diretorio: TenantClienteMoope[],
): ResultadoClienteMoope {
  const usados = sinaisUsados(sinais);

  const porDoc = decidirForte(
    tenantsPorDocumento(diretorio, sinais.documentos, sinais.hashesDocumento),
    "cnpj",
    usados,
  );
  if (porDoc) return porDoc;

  const porEmail = decidirForte(tenantsPorEmail(diretorio, sinais.emails), "email", usados);
  if (porEmail) return porEmail;

  const porTel = decidirForte(tenantsPorTelefone(diretorio, sinais.telefones), "telefone", usados);
  if (porTel) return porTel;

  const porVinculo = decidirForte(tenantsPorVinculo(diretorio, sinais.vinculos), "vinculo", usados);
  if (porVinculo) return porVinculo;

  const porNome = tenantsPorNome(diretorio, sinais.nomes);
  const idsNome = unicos(porNome.map((h) => h.id));
  if (idsNome.length === 1) return resultado("possivel", "nome", porNome[0]!, usados);
  if (idsNome.length > 1) return resultado("ambiguo", "nome", null, usados);

  return resultado("nao", null, null, usados);
}

export function hashDocumentoSePossivel(valor: string | null | undefined): string | null {
  const doc = documentoNormalizado(valor);
  if (!doc) return null;
  return hashCpf(normalizeCpf(doc));
}
