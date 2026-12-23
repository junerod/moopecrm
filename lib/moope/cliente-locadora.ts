/**
 * O CRM chama a locadora — leitura, nunca mutação.
 *
 * Credencial = o segredo de saída da conexão leva 1 (HMAC), não JWT humano
 * e não `mop_` na query. A locadora ainda não tem estas rotas nesta sessão;
 * o cliente falha fechado (404/401/5xx/timeout) e o inbox não quebra.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { decryptWebhookSecret } from "@/lib/webhooks/secrets";
import { enderecoDeLeitura } from "@/lib/moope/origem-da-leitura";
import { assinarSaida } from "@/lib/moope/eventos-outbound";
import { cpfOuCnpjDigitos, telefoneE164 } from "@/lib/moope/telefone";
import type { MoopeConnectionRow } from "@/lib/moope/tipos";

export const TIMEOUT_LOCADORA_MS = 4_000;

const COLS_CONEXAO =
  "id, organization_id, kind, partner_webhook_url, partner_api_url, inbound_key_prefix, inbound_key_hash, outbound_secret_enc, status, resposta_direta";

export type FalhaLocadora =
  | { ok: false; codigo: "sem_integracao" }
  | { ok: false; codigo: "sem_url" }
  | { ok: false; codigo: "sem_credencial" }
  | { ok: false; codigo: "entrada_invalida" }
  | { ok: false; codigo: "nao_encontrado" }
  | { ok: false; codigo: "ambiguo" }
  | { ok: false; codigo: "nao_autorizado" }
  | { ok: false; codigo: "indisponivel"; detalhe?: string };

export interface LookupLocatario {
  locatario_id: string;
  nome: string;
  contrato_status: string | null;
}

export interface RetratoLocatario {
  locatario_id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  placa: string | null;
  veiculo_modelo: string | null;
  contrato_titulo: string | null;
  contrato_status: string | null;
  faixa: string | null;
  amount_cents: number | null;
  days_late: number | null;
  portal_url: string | null;
  boleto_url: string | null;
  invoice_url: string | null;
  documentos: string[];
  pode: string[];
}

export interface ScriptAtendimento {
  menu: string | null;
  papeis: string[];
  identificar_por: string[];
  locatario_pode: string[];
  investidor_pode: string[];
  lead_pode: string[];
  desconhecido: "passar" | "perguntar" | "oferta";
  desconhecido_fazer: string | null;
  oferta_fazer: string | null;
}

export interface KmLimitado {
  valor_diario: number | null;
  valor_semanal: number | null;
  valor_mensal: number | null;
  km_inclusos: number | null;
  periodo: "DIA" | "SEMANA" | "MES" | null;
  km_a_mais: number | null;
}

export interface PacoteHoras {
  valor: number | null;
  horas: number | null;
  km_inclusos: number | null;
  km_a_mais: number | null;
}

export interface OfertaItem {
  modelo: string;
  marca: string | null;
  ano: number | null;
  placa: string | null;
  valor_diario: number | null;
  valor_semanal: number | null;
  valor_mensal: number | null;
  km_limitado?: KmLimitado;
  pacote_horas?: PacoteHoras;
  /** Lugares da ficha. Ausente não vira “cabe N pessoas”. */
  lugares: number | null;
  /** Dia em que o carro alugado volta, YYYY-MM-DD. Ausente não vira data. */
  volta_em: string | null;
  status: string | null;
  propulsao: string | null;
  eletrico: boolean;
  opcionais: string | null;
  foto_url: string | null;
}

export interface LookupInvestidor {
  investidor_id: string;
  nome: string;
}

export interface RetratoInvestidor {
  investidor_id: string;
  nome: string;
  telefone: string | null;
  ultimo_periodo: string | null;
  portal_url: string | null;
  pode: string[];
}

export type ResultadoLookup = ({ ok: true } & LookupLocatario) | FalhaLocadora;
export type ResultadoRetrato = ({ ok: true } & RetratoLocatario) | FalhaLocadora;
export type ResultadoAtendimento = ({ ok: true } & ScriptAtendimento) | FalhaLocadora;
export type ResultadoOferta = ({ ok: true; itens: OfertaItem[] } ) | FalhaLocadora;
export type ResultadoLookupInvestidor = ({ ok: true } & LookupInvestidor) | FalhaLocadora;
export type ResultadoRetratoInvestidor = ({ ok: true } & RetratoInvestidor) | FalhaLocadora;

function placaNormalizada(valor: unknown): string | undefined {
  if (typeof valor !== "string") return undefined;
  const s = valor.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return s.length >= 6 && s.length <= 8 ? s : undefined;
}

function listaTexto(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean);
}

function corpoData(json: unknown): Record<string, unknown> {
  const body = (json ?? {}) as Record<string, unknown>;
  if (body.data && typeof body.data === "object" && !Array.isArray(body.data)) {
    return body.data as Record<string, unknown>;
  }
  return body;
}

export function urlDaApiDaLocadora(conn: Pick<MoopeConnectionRow, "partner_api_url" | "partner_webhook_url">): string | null {
  return enderecoDeLeitura(conn).base;
}

/** Canonical do GET: método + path + query. Sem body. A locadora verifica o mesmo. */
export function canonicalDoGet(url: URL): string {
  return `GET\n${url.pathname}${url.search}`;
}

export async function carregarConexaoLocadora(
  admin: SupabaseClient,
  orgId: string,
): Promise<MoopeConnectionRow | null> {
  const { data } = await admin
    .from("moope_connections")
    .select(COLS_CONEXAO)
    .eq("organization_id", orgId)
    .eq("kind", "locadora")
    .eq("status", "active")
    .maybeSingle();
  return (data as MoopeConnectionRow | null) ?? null;
}

async function prepararChamada(
  admin: SupabaseClient,
  orgId: string,
): Promise<
  | { ok: true; base: string; secret: string }
  | FalhaLocadora
> {
  const conn = await carregarConexaoLocadora(admin, orgId);
  if (!conn) return { ok: false, codigo: "sem_integracao" };
  const base = urlDaApiDaLocadora(conn);
  if (!base) return { ok: false, codigo: "sem_url" };
  if (!conn.outbound_secret_enc) return { ok: false, codigo: "sem_credencial" };
  const secret = await decryptWebhookSecret(admin, conn.outbound_secret_enc);
  if (!secret) return { ok: false, codigo: "sem_credencial" };
  return { ok: true, base, secret };
}

export async function getLocadora(
  url: URL,
  secret: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<{ status: number; json: unknown } | { status: 0; json: null; detalhe: string }> {
  const fetchFn = deps.fetchFn ?? fetch;
  const corpoVazio = "";
  const headers: Record<string, string> = {
    accept: "application/json",
    "X-Moope-Signature": assinarSaida(secret, canonicalDoGet(url)),
  };
  // GET não tem body; a assinatura é do canonical, não de um JSON.
  void corpoVazio;
  try {
    const res = await fetchFn(url.toString(), {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(deps.timeoutMs ?? TIMEOUT_LOCADORA_MS),
    });
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, json };
  } catch (err) {
    return {
      status: 0,
      json: null,
      detalhe: err instanceof Error ? err.message : "rede",
    };
  }
}

function falhaHttp(status: number, json: unknown, detalhe?: string): FalhaLocadora {
  if (status === 404) return { ok: false, codigo: "nao_encontrado" };
  if (status === 409) return { ok: false, codigo: "ambiguo" };
  if (status === 401 || status === 403) return { ok: false, codigo: "nao_autorizado" };
  if (status === 0 || status >= 500) {
    return { ok: false, codigo: "indisponivel", detalhe };
  }
  const msg =
    json && typeof json === "object" && "error" in json
      ? String((json as { error?: unknown }).error)
      : `http_${status}`;
  return { ok: false, codigo: "indisponivel", detalhe: msg };
}

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Nome do carro citado pelo cliente. Vira `?q=` na gestão. Vazio não entra na URL. */
function consultaQ(v: unknown): string | undefined {
  const s = texto(v);
  if (!s) return undefined;
  return s.slice(0, 80);
}

function situacaoDaGestao(v: unknown): "disponivel" | "indisponivel" | "consulta_indisponivel" {
  const bruto = texto(v);
  if (!bruto) return "consulta_indisponivel";
  const n = bruto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (n === "disponivel" || n === "livre") return "disponivel";
  if (n === "indisponivel" || n === "alugado" || n === "alocado" || n === "reservado") return "indisponivel";
  if (n === "consulta_indisponivel") return "consulta_indisponivel";
  return "consulta_indisponivel";
}

function alternativasDaResposta(data: Record<string, unknown>): AlternativaDeFrota[] {
  const lista = Array.isArray(data.alternativas)
    ? data.alternativas
    : Array.isArray(data.carros)
      ? data.carros
      : [];
  if (lista.length === 0) return [];
  const itens: AlternativaDeFrota[] = [];
  for (const item of lista) {
    if (typeof item === "string") {
      const modelo = texto(item);
      if (modelo) {
        itens.push({ modelo, valor_diario: null, valor_semanal: null, valor_mensal: null });
      }
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const modelo = texto(row.modelo) ?? texto(row.nome) ?? texto(row.veiculo);
    if (!modelo) continue;
    itens.push({
      modelo,
      valor_diario: dinheiro(row.valor_diario),
      valor_semanal: dinheiro(row.valor_semanal),
      valor_mensal: dinheiro(row.valor_mensal),
      ...planosDaFicha(row),
    });
  }
  return itens;
}

function inteiro(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** 1 a 20. Fora disso, ou texto, a ficha não trouxe lugares. */
function lugaresDaFicha(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > 20) return null;
  return n;
}

/** Só AAAA-MM-DD válido. Qualquer outra forma fica de fora. */
function dataIso(v: unknown): string | null {
  const s = texto(v);
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [ano, mes, dia] = s.split("-").map(Number);
  if (ano == null || mes == null || dia == null) return null;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
  return s;
}

function dinheiro(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

export async function lookupLocatario(
  admin: SupabaseClient,
  orgId: string,
  chave: { phone?: unknown; cpf?: unknown; placa?: unknown; external_id?: unknown },
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoLookup> {
  const prep = await prepararChamada(admin, orgId);
  if (!prep.ok) return prep;

  const externalId = texto(chave.external_id);
  const phone = telefoneE164(chave.phone);
  const cpf = cpfOuCnpjDigitos(chave.cpf);
  const placa = placaNormalizada(chave.placa);
  if (!externalId && !phone && !cpf && !placa) return { ok: false, codigo: "entrada_invalida" };

  const url = new URL("/api/crm/locatario", `${prep.base}/`);
  if (externalId) url.searchParams.set("external_id", externalId);
  if (phone) url.searchParams.set("phone", phone);
  if (cpf) url.searchParams.set("cpf", cpf);
  if (placa) url.searchParams.set("placa", placa);

  const res = await getLocadora(url, prep.secret, deps);
  if (res.status !== 200) {
    return falhaHttp(res.status, res.json, "detalhe" in res ? res.detalhe : undefined);
  }
  const data = corpoData(res.json);
  const id = texto(data.locatario_id);
  const nome = texto(data.nome);
  if (!id || !nome) return { ok: false, codigo: "indisponivel", detalhe: "retrato_incompleto" };
  return {
    ok: true,
    locatario_id: id,
    nome,
    contrato_status: texto(data.contrato_status),
  };
}

export async function getRetratoLocatario(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoRetrato> {
  const prep = await prepararChamada(admin, orgId);
  if (!prep.ok) return prep;

  const id = locatarioId.trim();
  if (!id) return { ok: false, codigo: "entrada_invalida" };

  const url = new URL(`/api/crm/locatario/${encodeURIComponent(id)}/retrato`, `${prep.base}/`);
  const res = await getLocadora(url, prep.secret, deps);
  if (res.status !== 200) {
    return falhaHttp(res.status, res.json, "detalhe" in res ? res.detalhe : undefined);
  }
  const data = corpoData(res.json);
  const nome = texto(data.nome) ?? "";
  return {
    ok: true,
    locatario_id: texto(data.locatario_id) ?? id,
    nome,
    telefone: telefoneE164(data.telefone) ?? texto(data.telefone),
    email: texto(data.email),
    placa: texto(data.placa),
    veiculo_modelo: texto(data.veiculo_modelo),
    contrato_titulo: texto(data.contrato_titulo) ?? texto(data.title),
    contrato_status: texto(data.contrato_status),
    faixa: texto(data.faixa),
    amount_cents: inteiro(data.amount_cents),
    days_late: inteiro(data.days_late),
    portal_url: texto(data.portal_url),
    boleto_url: texto(data.boleto_url),
    invoice_url: texto(data.invoice_url),
    documentos: listaTexto(data.documentos),
    pode: listaTexto(data.pode),
  };
}

export async function getAtendimento(
  admin: SupabaseClient,
  orgId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoAtendimento> {
  const prep = await prepararChamada(admin, orgId);
  if (!prep.ok) return prep;
  const url = new URL("/api/crm/atendimento", `${prep.base}/`);
  const res = await getLocadora(url, prep.secret, deps);
  if (res.status !== 200) {
    return falhaHttp(res.status, res.json, "detalhe" in res ? res.detalhe : undefined);
  }
  const data = corpoData(res.json);
  return {
    ok: true,
    menu: texto(data.menu),
    papeis: listaTexto(data.papeis),
    identificar_por: listaTexto(data.identificar_por),
    locatario_pode: listaTexto(data.locatario_pode),
    investidor_pode: listaTexto(data.investidor_pode),
    lead_pode: listaTexto(data.lead_pode),
    desconhecido:
      data.desconhecido === "perguntar" || data.desconhecido === "oferta"
        ? data.desconhecido
        : "passar",
    desconhecido_fazer: texto(data.desconhecido_fazer),
    oferta_fazer: texto(data.oferta_fazer),
  };
}

export async function listarOferta(
  admin: SupabaseClient,
  orgId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
  filtros: { visao?: string; propulsao?: string; q?: string; lugares?: number } = {},
): Promise<ResultadoOferta> {
  const prep = await prepararChamada(admin, orgId);
  if (!prep.ok) return prep;
  const url = new URL("/api/crm/oferta", `${prep.base}/`);
  const visao = String(filtros.visao || "").trim().toLowerCase();
  const propulsao = String(filtros.propulsao || "").trim().toLowerCase();
  const q = consultaQ(filtros.q);
  const lugares = lugaresDaFicha(filtros.lugares);
  if (q) url.searchParams.set("q", q);
  if (lugares != null) url.searchParams.set("lugares", String(lugares));
  if (visao === "disponiveis" || visao === "todos" || visao === "alugados_fim") {
    url.searchParams.set("visao", visao);
  }
  if (propulsao === "eletrico" || propulsao === "combustao" || propulsao === "hibrido") {
    url.searchParams.set("propulsao", propulsao);
  }
  const res = await getLocadora(url, prep.secret, deps);
  if (res.status !== 200) {
    return falhaHttp(res.status, res.json, "detalhe" in res ? res.detalhe : undefined);
  }
  const body = (res.json ?? {}) as Record<string, unknown>;
  const raw = Array.isArray(body.data) ? body.data : Array.isArray(body) ? body : [];
  const itens: OfertaItem[] = raw
    .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object")
    .map((r) => {
      const status = String(texto(r.status) || "DISPONIVEL").toUpperCase();
      return {
        modelo: texto(r.modelo) ?? "Veículo",
        marca: texto(r.marca),
        ano: inteiro(r.ano),
        placa: texto(r.placa),
        valor_diario: dinheiro(r.valor_diario),
        valor_semanal: dinheiro(r.valor_semanal),
        valor_mensal: dinheiro(r.valor_mensal),
        ...planosDaFicha(r),
        lugares: lugaresDaFicha(r.lugares),
        volta_em: dataIso(r.volta_em),
        status: status === "ALUGADO" || status === "RESERVADO" ? status : "DISPONIVEL",
        propulsao: texto(r.propulsao),
        eletrico: r.eletrico === true || texto(r.propulsao) === "eletrico",
        opcionais: texto(r.opcionais),
        foto_url: texto(r.foto_url),
      };
    });
  return { ok: true, itens };
}

export async function lookupInvestidor(
  admin: SupabaseClient,
  orgId: string,
  chave: { phone?: unknown; cpf?: unknown },
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoLookupInvestidor> {
  const prep = await prepararChamada(admin, orgId);
  if (!prep.ok) return prep;
  const phone = telefoneE164(chave.phone);
  const cpf = cpfOuCnpjDigitos(chave.cpf);
  if (!phone && !cpf) return { ok: false, codigo: "entrada_invalida" };
  const url = new URL("/api/crm/investidor", `${prep.base}/`);
  if (phone) url.searchParams.set("phone", phone);
  if (cpf) url.searchParams.set("cpf", cpf);
  const res = await getLocadora(url, prep.secret, deps);
  if (res.status !== 200) {
    return falhaHttp(res.status, res.json, "detalhe" in res ? res.detalhe : undefined);
  }
  const data = corpoData(res.json);
  const id = texto(data.investidor_id);
  const nome = texto(data.nome);
  if (!id || !nome) return { ok: false, codigo: "indisponivel", detalhe: "retrato_incompleto" };
  return { ok: true, investidor_id: id, nome };
}

export async function getRetratoInvestidor(
  admin: SupabaseClient,
  orgId: string,
  investidorId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoRetratoInvestidor> {
  const prep = await prepararChamada(admin, orgId);
  if (!prep.ok) return prep;
  const id = investidorId.trim();
  if (!id) return { ok: false, codigo: "entrada_invalida" };
  const url = new URL(`/api/crm/investidor/${encodeURIComponent(id)}/retrato`, `${prep.base}/`);
  const res = await getLocadora(url, prep.secret, deps);
  if (res.status !== 200) {
    return falhaHttp(res.status, res.json, "detalhe" in res ? res.detalhe : undefined);
  }
  const data = corpoData(res.json);
  return {
    ok: true,
    investidor_id: texto(data.investidor_id) ?? id,
    nome: texto(data.nome) ?? "",
    telefone: telefoneE164(data.telefone) ?? texto(data.telefone),
    ultimo_periodo: texto(data.ultimo_periodo),
    portal_url: texto(data.portal_url),
    pode: listaTexto(data.pode),
  };
}

export interface LocacaoResumo {
  locacao_id: string;
  status: string | null;
  inicio: string | null;
  termino: string | null;
  veiculo: string | null;
  placa: string | null;
  valor: number | null;
  renovacao: string | null;
}

export interface ParcelaResumo {
  parcela_id: string;
  vencimento: string | null;
  valor: number | null;
  status: string | null;
  atraso_dias: number | null;
}

export interface SegundaViaOficial {
  boleto_url: string | null;
  pix_url: string | null;
  portal_url: string | null;
}

export interface AlternativaDeFrota {
  modelo: string;
  valor_diario: number | null;
  valor_semanal: number | null;
  valor_mensal: number | null;
  /** DISPONIVEL / ALUGADO quando a gestão mandou a lista do período. */
  status?: string | null;
  km_limitado?: KmLimitado;
  pacote_horas?: PacoteHoras;
}

export interface DisponibilidadePeriodo {
  situacao: "disponivel" | "indisponivel" | "consulta_indisponivel";
  carro: string | null;
  categoria: string | null;
  unidade: string | null;
  inicio: string | null;
  fim: string | null;
  preco: number | null;
  /** Tarifas do carro citado, quando a consulta achou um só. Vazio não vira número. */
  valor_diario: number | null;
  valor_semanal: number | null;
  valor_mensal: number | null;
  km_limitado?: KmLimitado;
  pacote_horas?: PacoteHoras;
  /** Dia em que o carro indisponível volta. Ausente não vira data. */
  volta_em: string | null;
  alternativas: AlternativaDeFrota[];
}

export interface DiaDaCotacao {
  data: string;
  valor_diario: number | null;
  tabela: string | null;
  vigencia_inicio: string | null;
  vigencia_fim: string | null;
}

export interface PlanoDaCotacao {
  plano_id: string;
  plano_nome: string | null;
  diarias: number | null;
  total: number | null;
  valor_pix: number | null;
  pix_percentual: number | null;
  desconto_percentual: number | null;
  desconto_min_diarias: number | null;
  valor_com_desconto: number | null;
  km_texto: string | null;
  dias: DiaDaCotacao[];
}

/** Pacote fechado pelo Frotas. O CRM não recalcula diária, Pix nem desconto. */
export interface CotacaoFechada {
  encontrado: boolean;
  modelo: string | null;
  placa: string | null;
  inicio: string | null;
  fim: string | null;
  situacao: "disponivel" | "indisponivel" | "consulta_indisponivel" | null;
  escolher: boolean;
  planos: PlanoDaCotacao[];
  plano_id: string | null;
  diarias: number | null;
  dias: DiaDaCotacao[];
  total: number | null;
  pix_percentual: number | null;
  valor_pix: number | null;
  desconto_percentual: number | null;
  desconto_min_diarias: number | null;
  valor_com_desconto: number | null;
  alternativas: AlternativaDeFrota[];
}

export interface UnidadeResumo {
  unidade_id: string;
  nome: string;
  cidade: string | null;
}

export interface ItemOperacional {
  data: string | null;
  descricao: string;
  valor: number | null;
  status: string | null;
}

export type ResultadoLocacoes = ({ ok: true; itens: LocacaoResumo[] }) | FalhaLocadora;
export type ResultadoFinanceiro = ({ ok: true; parcelas: ParcelaResumo[] } & SegundaViaOficial) | FalhaLocadora;
export type ResultadoSegundaVia = ({ ok: true } & SegundaViaOficial) | FalhaLocadora;
export type ResultadoDisponibilidade = ({ ok: true } & DisponibilidadePeriodo) | FalhaLocadora;
export type ResultadoCotacao = ({ ok: true } & CotacaoFechada) | FalhaLocadora;
export type ResultadoUnidades = ({ ok: true; itens: UnidadeResumo[] }) | FalhaLocadora;
export type ResultadoListaOperacional = ({ ok: true; itens: ItemOperacional[] }) | FalhaLocadora;

async function getJsonAutenticado(
  admin: SupabaseClient,
  orgId: string,
  path: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
  query: Record<string, string | undefined> = {},
): Promise<{ ok: true; data: Record<string, unknown>; json: unknown } | FalhaLocadora> {
  const prep = await prepararChamada(admin, orgId);
  if (!prep.ok) return prep;
  const url = new URL(path, `${prep.base}/`);
  for (const [k, v] of Object.entries(query)) {
    if (v) url.searchParams.set(k, v);
  }
  const res = await getLocadora(url, prep.secret, deps);
  if (res.status !== 200) {
    return falhaHttp(res.status, res.json, "detalhe" in res ? res.detalhe : undefined);
  }
  return { ok: true, data: corpoData(res.json), json: res.json };
}

function itensDoCorpo(json: unknown): Record<string, unknown>[] {
  const body = (json ?? {}) as Record<string, unknown>;
  const raw = Array.isArray(body.data) ? body.data : Array.isArray(body.itens) ? body.itens : Array.isArray(body) ? body : [];
  return raw.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object");
}

export async function consultarLocacao(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoLocacoes> {
  const id = locatarioId.trim();
  if (!id) return { ok: false, codigo: "entrada_invalida" };
  const r = await getJsonAutenticado(admin, orgId, `/api/crm/locatario/${encodeURIComponent(id)}/locacoes`, deps);
  if (!r.ok) return r;
  const itens: LocacaoResumo[] = itensDoCorpo(r.json).map((row) => ({
    locacao_id: texto(row.locacao_id) ?? texto(row.id) ?? "",
    status: texto(row.status),
    inicio: texto(row.inicio) ?? texto(row.data_inicio),
    termino: texto(row.termino) ?? texto(row.data_termino) ?? texto(row.data_fim),
    veiculo: texto(row.veiculo) ?? texto(row.veiculo_modelo) ?? texto(row.modelo),
    placa: texto(row.placa),
    valor: dinheiro(row.valor) ?? dinheiro(row.valor_total),
    renovacao: texto(row.renovacao) ?? texto(row.prorrogacao),
  })).filter((x) => x.locacao_id);
  return { ok: true, itens };
}

export async function consultarFinanceiro(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoFinanceiro> {
  const id = locatarioId.trim();
  if (!id) return { ok: false, codigo: "entrada_invalida" };
  const r = await getJsonAutenticado(admin, orgId, `/api/crm/locatario/${encodeURIComponent(id)}/financeiro`, deps);
  if (!r.ok) return r;
  const parcelas: ParcelaResumo[] = itensDoCorpo(r.json).map((row) => ({
    parcela_id: texto(row.parcela_id) ?? texto(row.id) ?? "",
    vencimento: texto(row.vencimento),
    valor: dinheiro(row.valor),
    status: texto(row.status),
    atraso_dias: inteiro(row.atraso_dias) ?? inteiro(row.days_late),
  })).filter((x) => x.parcela_id);
  return {
    ok: true,
    parcelas,
    boleto_url: texto(r.data.boleto_url),
    pix_url: texto(r.data.pix_url),
    portal_url: texto(r.data.portal_url),
  };
}

export async function obterSegundaVia(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoSegundaVia> {
  const id = locatarioId.trim();
  if (!id) return { ok: false, codigo: "entrada_invalida" };
  const r = await getJsonAutenticado(admin, orgId, `/api/crm/locatario/${encodeURIComponent(id)}/segunda-via`, deps);
  if (!r.ok) return r;
  return {
    ok: true,
    boleto_url: texto(r.data.boleto_url),
    pix_url: texto(r.data.pix_url),
    portal_url: texto(r.data.portal_url),
  };
}

export async function consultarDisponibilidade(
  admin: SupabaseClient,
  orgId: string,
  filtro: { categoria?: unknown; unidade?: unknown; inicio?: unknown; fim?: unknown; q?: unknown },
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoDisponibilidade> {
  const inicio = texto(filtro.inicio);
  const fim = texto(filtro.fim);
  if (!inicio || !fim) return { ok: false, codigo: "entrada_invalida" };
  const q = consultaQ(filtro.q);
  const r = await getJsonAutenticado(admin, orgId, "/api/crm/disponibilidade", deps, {
    categoria: texto(filtro.categoria) ?? undefined,
    unidade: texto(filtro.unidade) ?? undefined,
    inicio,
    fim,
    q,
  });
  if (!r.ok) return r;
  const corpo = r.json && typeof r.json === "object" ? (r.json as Record<string, unknown>) : {};
  let situacao = situacaoDaGestao(r.data.situacao ?? corpo.situacao);
  const comAlternativas = alternativasDaResposta(r.data);
  let alternativas = comAlternativas.length > 0 ? comAlternativas : alternativasDaResposta(corpo);
  // Sem q a gestão devolve `veiculos` do período e NÃO manda `situacao`.
  // Sem este ramo a consulta virava `consulta_indisponivel` com lista vazia.
  if (!q && situacao === "consulta_indisponivel") {
    const doPeriodo = veiculosDoPeriodo(r.data).length > 0 ? veiculosDoPeriodo(r.data) : veiculosDoPeriodo(corpo);
    if (doPeriodo.length > 0) {
      const livres = doPeriodo.filter((v) => !v.status || v.status === "DISPONIVEL");
      alternativas = livres.length > 0 ? livres : doPeriodo;
      situacao = livres.length > 0 ? "disponivel" : "indisponivel";
    }
  }
  const tarifas = tarifasDoCorpo(r.data);
  return {
    ok: true,
    situacao,
    carro: texto(r.data.modelo) ?? texto(r.data.q) ?? q ?? null,
    categoria: texto(r.data.categoria),
    unidade: texto(r.data.unidade),
    inicio: texto(r.data.inicio) ?? inicio,
    fim: texto(r.data.fim) ?? fim,
    preco: dinheiro(r.data.preco ?? corpo.preco),
    valor_diario: tarifas.valor_diario,
    valor_semanal: tarifas.valor_semanal,
    valor_mensal: tarifas.valor_mensal,
    ...tarifas.planos,
    volta_em: dataIso(r.data.volta_em ?? corpo.volta_em) ?? voltaDoCorpo(r.data),
    alternativas,
  };
}

function inteiroOuZero(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < 0) return null;
  return n;
}

function diaDaCotacao(v: unknown): DiaDaCotacao | null {
  if (!v || typeof v !== "object") return null;
  const row = v as Record<string, unknown>;
  const data = dataIso(row.data);
  if (!data) return null;
  return {
    data,
    valor_diario: dinheiro(row.valor_diario),
    tabela: texto(row.tabela),
    vigencia_inicio: dataIso(row.vigencia_inicio),
    vigencia_fim: dataIso(row.vigencia_fim),
  };
}

function planoDaCotacao(v: unknown): PlanoDaCotacao | null {
  if (!v || typeof v !== "object") return null;
  const row = v as Record<string, unknown>;
  const plano_id = texto(row.plano_id);
  if (!plano_id) return null;
  const dias = Array.isArray(row.dias) ? row.dias.map(diaDaCotacao).filter((d): d is DiaDaCotacao => d != null) : [];
  return {
    plano_id,
    plano_nome: texto(row.plano_nome),
    diarias: inteiroOuZero(row.diarias),
    total: dinheiro(row.total),
    valor_pix: dinheiro(row.valor_pix),
    pix_percentual: dinheiro(row.pix_percentual),
    desconto_percentual: dinheiro(row.desconto_percentual),
    desconto_min_diarias: inteiroOuZero(row.desconto_min_diarias),
    valor_com_desconto: dinheiro(row.valor_com_desconto),
    km_texto: texto(row.km_texto),
    dias,
  };
}

export async function consultarCotacao(
  admin: SupabaseClient,
  orgId: string,
  filtro: { q?: unknown; inicio?: unknown; fim?: unknown; tipo_km?: unknown; placa?: unknown },
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoCotacao> {
  const inicio = dataIso(filtro.inicio) ?? texto(filtro.inicio);
  const fim = dataIso(filtro.fim) ?? texto(filtro.fim);
  const q = consultaQ(filtro.q);
  const placa = texto(filtro.placa);
  if (!inicio || !fim || (!q && !placa)) return { ok: false, codigo: "entrada_invalida" };
  const r = await getJsonAutenticado(admin, orgId, "/api/crm/cotacao", deps, {
    inicio,
    fim,
    q,
    placa: placa ?? undefined,
    tipo_km: texto(filtro.tipo_km) ?? undefined,
  });
  if (!r.ok) return r;
  const corpo = r.json && typeof r.json === "object" ? (r.json as Record<string, unknown>) : {};
  const data = Object.keys(r.data).length > 0 ? r.data : corpo;
  const planos = Array.isArray(data.planos)
    ? data.planos.map(planoDaCotacao).filter((p): p is PlanoDaCotacao => p != null)
    : [];
  const dias = Array.isArray(data.dias)
    ? data.dias.map(diaDaCotacao).filter((d): d is DiaDaCotacao => d != null)
    : [];
  const total = dinheiro(data.total);
  const escolher = data.escolher === true;
  if (!escolher && total == null && planos.length === 0) {
    return { ok: false, codigo: "indisponivel", detalhe: "cotacao_incompleta" };
  }
  const situacaoBruta = data.situacao;
  return {
    ok: true,
    encontrado: data.encontrado !== false,
    modelo: texto(data.modelo) ?? q ?? null,
    placa: texto(data.placa) ?? placa,
    inicio: dataIso(data.inicio) ?? inicio,
    fim: dataIso(data.fim) ?? fim,
    situacao: situacaoBruta == null || situacaoBruta === ""
      ? null
      : situacaoDaGestao(situacaoBruta),
    escolher,
    planos,
    plano_id: texto(data.plano_id),
    diarias: inteiroOuZero(data.diarias),
    dias,
    total,
    pix_percentual: dinheiro(data.pix_percentual),
    valor_pix: dinheiro(data.valor_pix),
    desconto_percentual: dinheiro(data.desconto_percentual),
    desconto_min_diarias: inteiroOuZero(data.desconto_min_diarias),
    valor_com_desconto: dinheiro(data.valor_com_desconto),
    alternativas: alternativasDaResposta(data),
  };
}

function veiculosDoPeriodo(data: Record<string, unknown>): AlternativaDeFrota[] {
  const lista = Array.isArray(data.veiculos) ? data.veiculos : [];
  const itens: AlternativaDeFrota[] = [];
  for (const item of lista) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const modelo = texto(row.modelo) ?? texto(row.nome) ?? texto(row.veiculo);
    if (!modelo) continue;
    const statusBruto = texto(row.status) ?? texto(row.situacao);
    itens.push({
      modelo,
      valor_diario: dinheiro(row.valor_diario),
      valor_semanal: dinheiro(row.valor_semanal),
      valor_mensal: dinheiro(row.valor_mensal),
      status: statusBruto,
    });
  }
  return itens;
}

/** A tarifa da raiz ganha. Se não veio, usa o único carro de `veiculos`. */
function tarifasDoCorpo(data: Record<string, unknown>): {
  valor_diario: number | null;
  valor_semanal: number | null;
  valor_mensal: number | null;
  planos: { km_limitado?: KmLimitado; pacote_horas?: PacoteHoras };
} {
  const lista = Array.isArray(data.veiculos) ? data.veiculos : [];
  const unico = lista.length === 1 && lista[0] && typeof lista[0] === "object"
    ? (lista[0] as Record<string, unknown>)
    : null;
  const pegar = (chave: string) => dinheiro(data[chave]) ?? (unico ? dinheiro(unico[chave]) : null);
  const planos = planosDaFicha(data);
  const doUnico = unico ? planosDaFicha(unico) : {};
  return {
    valor_diario: pegar("valor_diario"),
    valor_semanal: pegar("valor_semanal"),
    valor_mensal: pegar("valor_mensal"),
    planos: {
      ...(doUnico.km_limitado && !planos.km_limitado ? { km_limitado: doUnico.km_limitado } : {}),
      ...(doUnico.pacote_horas && !planos.pacote_horas ? { pacote_horas: doUnico.pacote_horas } : {}),
      ...planos,
    },
  };
}

function inteiroPositivo(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < 1) return null;
  return n;
}

function periodoKm(v: unknown): "DIA" | "SEMANA" | "MES" | null {
  const s = texto(v);
  if (s === "DIA" || s === "SEMANA" || s === "MES") return s;
  return null;
}

/** Plano só entra com preço. Campo vazio não vira zero. */
function kmLimitadoDe(v: unknown): KmLimitado | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const plano: KmLimitado = {
    valor_diario: dinheiro(o.valor_diario),
    valor_semanal: dinheiro(o.valor_semanal),
    valor_mensal: dinheiro(o.valor_mensal),
    km_inclusos: inteiroPositivo(o.km_inclusos),
    periodo: periodoKm(o.periodo),
    km_a_mais: dinheiro(o.km_a_mais),
  };
  const temPreco = plano.valor_diario != null || plano.valor_semanal != null || plano.valor_mensal != null;
  return temPreco ? plano : null;
}

function pacoteHorasDe(v: unknown): PacoteHoras | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const valor = dinheiro(o.valor);
  if (valor == null) return null;
  return {
    valor,
    horas: inteiroPositivo(o.horas),
    km_inclusos: inteiroPositivo(o.km_inclusos),
    km_a_mais: dinheiro(o.km_a_mais),
  };
}

function planosDaFicha(row: Record<string, unknown>): { km_limitado?: KmLimitado; pacote_horas?: PacoteHoras } {
  const km = kmLimitadoDe(row.km_limitado);
  const pac = pacoteHorasDe(row.pacote_horas);
  return {
    ...(km ? { km_limitado: km } : {}),
    ...(pac ? { pacote_horas: pac } : {}),
  };
}

function voltaDoCorpo(data: Record<string, unknown>): string | null {
  const lista = Array.isArray(data.veiculos) ? data.veiculos : [];
  if (lista.length === 0) return null;
  const datas = lista.map((item) =>
    item && typeof item === "object" ? dataIso((item as Record<string, unknown>).volta_em) : null,
  );
  if (datas.some((dia) => !dia)) return null;
  return (datas as string[]).reduce((maior, dia) => (dia > maior ? dia : maior));
}

export async function consultarManutencao(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoListaOperacional> {
  return consultarListaOperacional(admin, orgId, locatarioId, "manutencao", deps);
}

export async function consultarMultas(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoListaOperacional> {
  return consultarListaOperacional(admin, orgId, locatarioId, "multas", deps);
}

export async function consultarSinistros(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoListaOperacional> {
  return consultarListaOperacional(admin, orgId, locatarioId, "sinistros", deps);
}

export async function consultarVistoria(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoListaOperacional> {
  return consultarListaOperacional(admin, orgId, locatarioId, "vistoria", deps);
}

export async function consultarDocumentos(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoListaOperacional> {
  return consultarListaOperacional(admin, orgId, locatarioId, "documentos", deps);
}

async function consultarListaOperacional(
  admin: SupabaseClient,
  orgId: string,
  locatarioId: string,
  recurso: "manutencao" | "multas" | "sinistros" | "vistoria" | "documentos",
  deps: { fetchFn?: typeof fetch; timeoutMs?: number },
): Promise<ResultadoListaOperacional> {
  const id = locatarioId.trim();
  if (!id) return { ok: false, codigo: "entrada_invalida" };
  const r = await getJsonAutenticado(admin, orgId, `/api/crm/locatario/${encodeURIComponent(id)}/${recurso}`, deps);
  if (!r.ok) return r;
  const itens: ItemOperacional[] = itensDoCorpo(r.json).map((row) => ({
    data: texto(row.data) ?? texto(row.data_evento),
    descricao: texto(row.descricao) ?? texto(row.titulo) ?? recurso,
    valor: dinheiro(row.valor),
    status: texto(row.status),
  }));
  return { ok: true, itens };
}

export async function listarUnidades(
  admin: SupabaseClient,
  orgId: string,
  deps: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<ResultadoUnidades> {
  const r = await getJsonAutenticado(admin, orgId, "/api/crm/unidades", deps);
  if (!r.ok) return r;
  const itens: UnidadeResumo[] = itensDoCorpo(r.json).map((row) => ({
    unidade_id: texto(row.unidade_id) ?? texto(row.id) ?? "",
    nome: texto(row.nome) ?? "",
    cidade: texto(row.cidade),
  })).filter((x) => x.unidade_id && x.nome);
  return { ok: true, itens };
}
