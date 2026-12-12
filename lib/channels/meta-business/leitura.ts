/**
 * O que a Marketing API devolve, sem completar número que a Meta não mandou.
 */
export interface ContaDeAnuncio {
  id: string;
  nome: string;
  moeda: string;
  status: string;
  gasto: number | null;
}

export interface CampanhaLida {
  id: string;
  nome: string;
  conta: string;
  moeda: string;
  status: string;
  verba: number | null;
  impressoes: number | null;
  cliques: number | null;
  alcance: number | null;
}

export type MotivoDoNegocio = "token_expirado" | "sem_permissao" | "rede";

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
}

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() && Number.isFinite(Number(v))) return Number(v);
  return null;
}

const DIVISOR: Record<string, number> = { JPY: 1, KRW: 1, VND: 1 };

export function gastoDaConta(amountSpent: unknown, moeda: string): number | null {
  const bruto = num(amountSpent);
  if (bruto == null) return null;
  const divisor = DIVISOR[moeda] ?? 100;
  return bruto / divisor;
}

export function rotuloStatusConta(codigo: unknown): string {
  const n = num(codigo);
  if (n === 1) return "Ativa";
  if (n === 2) return "Desativada";
  if (n === 3) return "Pendente";
  if (n === 9) return "Em carência";
  if (n === 101) return "Fechada";
  return n == null ? "Sem status" : `Status ${n}`;
}

export function rotuloStatusCampanha(codigo: unknown): string {
  const s = str(codigo)?.toUpperCase() ?? "";
  if (s === "ACTIVE") return "No ar";
  if (s === "PAUSED" || s === "CAMPAIGN_PAUSED" || s === "ADSET_PAUSED") return "Pausada";
  if (s === "ARCHIVED") return "Arquivada";
  if (s === "DELETED") return "Apagada";
  if (s === "IN_PROCESS") return "Em análise";
  if (s === "WITH_ISSUES") return "Com problema";
  return s ? s.charAt(0) + s.slice(1).toLowerCase() : "Sem status";
}

export function contasDoCorpo(body: unknown): ContaDeAnuncio[] {
  const data = obj(body)?.data;
  if (!Array.isArray(data)) return [];
  const contas: ContaDeAnuncio[] = [];
  for (const item of data) {
    const row = obj(item);
    const id = str(row?.id);
    if (!row || !id) continue;
    const moeda = str(row.currency) ?? "BRL";
    contas.push({
      id,
      nome: str(row.name) ?? id,
      moeda,
      status: rotuloStatusConta(row.account_status),
      gasto: gastoDaConta(row.amount_spent, moeda),
    });
  }
  return contas;
}

export function campanhasDoCorpo(body: unknown, conta: string, moeda: string): CampanhaLida[] {
  const data = obj(body)?.data;
  if (!Array.isArray(data)) return [];
  const campanhas: CampanhaLida[] = [];
  for (const item of data) {
    const row = obj(item);
    const id = str(row?.id);
    if (!row || !id) continue;
    const lista = obj(row.insights)?.data;
    const insight = Array.isArray(lista) ? obj(lista[0]) : null;
    campanhas.push({
      id,
      nome: str(row.name) ?? "(sem nome)",
      conta,
      moeda,
      status: rotuloStatusCampanha(row.effective_status),
      verba: num(insight?.spend),
      impressoes: num(insight?.impressions),
      cliques: num(insight?.clicks),
      alcance: num(insight?.reach),
    });
  }
  return campanhas;
}

export function motivoDoNegocio(status: number, message: string, code?: number): MotivoDoNegocio {
  const m = message.toLowerCase();
  if (code === 190 || m.includes("session has expired") || m.includes("error validating access token")) {
    return "token_expirado";
  }
  if (status === 400 || status === 403 || m.includes("permission") || m.includes("scope")) {
    return "sem_permissao";
  }
  return "rede";
}

export function idsTurbinadosDoCorpo(body: unknown): string[] {
  const data = obj(body)?.data;
  if (!Array.isArray(data)) return [];
  const ids: string[] = [];
  for (const item of data) {
    const id = str(obj(obj(item)?.creative)?.effective_instagram_media_id);
    if (id) ids.push(id);
  }
  return ids;
}

export async function listarMidiasTurbinadas(input: {
  token: string;
  graphVersion: string;
  fetchImpl?: typeof fetch;
}): Promise<string[]> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const base = `https://graph.facebook.com/${input.graphVersion}`;
  let contas: Response;
  try {
    contas = await fetchImpl(`${base}/me/adaccounts?fields=id&limit=2`, {
      headers: { Authorization: `Bearer ${input.token}` },
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    return [];
  }
  const corpo: unknown = await contas.json().catch(() => ({}));
  if (!contas.ok) return [];
  const ids: string[] = [];
  for (const conta of contasDoCorpo(corpo).slice(0, 2)) {
    let anuncios: Response;
    try {
      anuncios = await fetchImpl(
        `${base}/${encodeURIComponent(conta.id)}/ads?fields=${encodeURIComponent("creative{effective_instagram_media_id}")}&limit=40`,
        { headers: { Authorization: `Bearer ${input.token}` }, signal: AbortSignal.timeout(4000) },
      );
    } catch {
      continue;
    }
    const lista: unknown = await anuncios.json().catch(() => ({}));
    if (!anuncios.ok) continue;
    ids.push(...idsTurbinadosDoCorpo(lista));
  }
  return ids;
}

export async function lerPainelDeAnuncios(input: {
  token: string;
  graphVersion: string;
  fetchImpl?: typeof fetch;
}): Promise<
  | { ok: true; contas: ContaDeAnuncio[]; campanhas: CampanhaLida[] }
  | { ok: false; motivo: MotivoDoNegocio; detalhe?: string }
> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const base = `https://graph.facebook.com/${input.graphVersion}`;
  const campos = "id,name,account_status,currency,amount_spent";
  let res: Response;
  try {
    res = await fetchImpl(`${base}/me/adaccounts?fields=${campos}&limit=8`, {
      headers: { Authorization: `Bearer ${input.token}` },
    });
  } catch {
    return { ok: false, motivo: "rede" };
  }
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = obj(obj(body)?.error);
    const message = str(error?.message) ?? `http_${res.status}`;
    const code = typeof error?.code === "number" ? error.code : undefined;
    const motivo = motivoDoNegocio(res.status, message, code);
    return motivo === "token_expirado" ? { ok: false, motivo } : { ok: false, motivo, detalhe: message };
  }
  const contas = contasDoCorpo(body).slice(0, 3);
  const campanhas: CampanhaLida[] = [];
  for (const conta of contas) {
    const fields =
      "id,name,effective_status,insights.date_preset(last_7d){impressions,clicks,spend,reach}";
    let lista: Response;
    try {
      lista = await fetchImpl(
        `${base}/${encodeURIComponent(conta.id)}/campaigns?fields=${encodeURIComponent(fields)}&limit=12`,
        { headers: { Authorization: `Bearer ${input.token}` } },
      );
    } catch {
      continue;
    }
    const corpo: unknown = await lista.json().catch(() => ({}));
    if (!lista.ok) continue;
    campanhas.push(...campanhasDoCorpo(corpo, conta.nome, conta.moeda));
  }
  return { ok: true, contas, campanhas };
}
