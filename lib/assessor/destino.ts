import type { AssessorContact } from "./config";

/** Comando na fila. O sufixo `_requested` é o que o gate de consumidor exige. */
export const EVENTO_ALERTA_LEAD = "assessor.lead_alert_requested";

export const CONSUMER_ALERTA_LEAD = "assessor-lead-alert.v1";

/** A fila tenta de novo em um minuto. Não espera a linha voltar “depois”. */
export const REPETIR_EM_MS = 60_000;

/**
 * `processing` órfão (processo morreu no meio do envio) volta para a fila.
 * Maior que o timeout do aviso, para não soltar a linha enquanto ela ainda
 * está saindo.
 */
export const PRESO_DEPOIS_MS = 5 * 60_000;

export function chaveTelefone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-11);
}

/**
 * O canal às vezes devolve um @lid de OUTRA conversa. Aviso de lead só pode
 * ir para o número pedido (ou a grafia do nono dígito). @lid sem o telefone
 * no identificador não entra: melhor não avisar do que avisar a pessoa errada.
 */
export function destinoCompativelComPedido(pedido: string, resolvido: string): string {
  if (!resolvido.includes("@") || resolvido.endsWith("@lid")) return pedido;
  const got = (resolvido.split("@")[0] ?? "").replace(/\D/g, "");
  const pedidoDigitos = pedido.replace(/\D/g, "");
  if (!got || !pedidoDigitos) return pedido;
  if (got === pedidoDigitos) return resolvido;
  if (got.slice(-11) === pedidoDigitos.slice(-11)) return resolvido;
  const semNono = (d: string) =>
    d.startsWith("55") && d.length === 13 && d[4] === "9" ? `${d.slice(0, 4)}${d.slice(5)}` : d;
  if (semNono(got) === semNono(pedidoDigitos)) return resolvido;
  return pedido;
}

function soDigitos(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Alerta de lead só vai para quem está no cadastro da organização com o
 * alerta de lead ligado. Número fixo de outra lista não entra.
 */
export function destinosLiberadosDoLead(contacts: AssessorContact[]): string[] {
  const lista: string[] = [];
  for (const c of contacts) {
    if (!c.leadEnabled) continue;
    const phone = c.phone.trim();
    if (soDigitos(phone).length < 10) continue;
    const chave = chaveTelefone(phone);
    if (lista.some((p) => chaveTelefone(p) === chave)) continue;
    lista.push(phone);
  }
  return lista;
}

/** Tira da leva quem não está na lista liberada agora. */
export function soEnviaParaLiberados(phones: string[], liberados: readonly string[]): string[] {
  const ok = new Set(liberados.map(chaveTelefone).filter((k) => k.length >= 10));
  const lista: string[] = [];
  for (const phone of phones) {
    const chave = chaveTelefone(phone);
    if (!ok.has(chave)) continue;
    if (lista.some((p) => chaveTelefone(p) === chave)) continue;
    lista.push(phone);
  }
  return lista;
}

export type SessaoDaOrg = {
  organization_id: string;
  status: string;
  nome_da_sessao: string | null;
  archived_at?: string | null;
};

/**
 * Sessão de envio: WORKING, da mesma organização, com nome.
 * Linha de outra empresa — mesmo que seja o comercial — não serve.
 */
export function sessaoDaPropriaOrganizacao(
  sessions: readonly SessaoDaOrg[],
  organizationId: string,
): string | null {
  const hit = sessions.find(
    (s) =>
      s.organization_id === organizationId &&
      s.status === "WORKING" &&
      !s.archived_at &&
      Boolean(s.nome_da_sessao),
  );
  return hit?.nome_da_sessao ?? null;
}

export function aindaPorEnviar(liberados: readonly string[], entregues: readonly string[]): string[] {
  const feitos = new Set(entregues.map(chaveTelefone));
  return soEnviaParaLiberados([...liberados], liberados).filter((p) => !feitos.has(chaveTelefone(p)));
}

export type EntregaDeLead = { phone: string; ok: boolean };

export type FechamentoDeLead = {
  entregues: string[];
  status: "ok" | "retry";
  retry_at?: string;
  detail: string;
};

/**
 * Fecha uma tentativa. Falha de quem ainda está liberado volta para a fila.
 * Acerto de número que não está liberado não conta e não é reenviado.
 * Não existe desfecho “dead”: a mensagem não é descartada por cansaço.
 */
export function fecharTentativa(input: {
  liberados: readonly string[];
  entreguesAntes: readonly string[];
  resultados: readonly EntregaDeLead[];
  agora: number;
}): FechamentoDeLead {
  const entregues = [...input.entreguesAntes];
  const feitos = new Set(entregues.map(chaveTelefone));
  const liberados = new Set(input.liberados.map(chaveTelefone));
  for (const r of input.resultados) {
    if (!r.ok) continue;
    const chave = chaveTelefone(r.phone);
    if (!liberados.has(chave) || feitos.has(chave)) continue;
    feitos.add(chave);
    entregues.push(chave);
  }
  const pendentes = aindaPorEnviar(input.liberados, entregues);
  if (!pendentes.length) {
    return {
      entregues,
      status: "ok",
      detail: input.liberados.length ? "entregue" : "sem_destino_liberado",
    };
  }
  return {
    entregues,
    status: "retry",
    retry_at: new Date(input.agora + REPETIR_EM_MS).toISOString(),
    detail: "aguardando_envio",
  };
}

/** O que a fila faz com o desfecho. Retry continua `pending`. Nunca `dead`. */
export function statusDepoisDaTentativa(status: FechamentoDeLead["status"]): "pending" | "done" {
  return status === "retry" ? "pending" : "done";
}

export type PayloadAlertaLead = {
  texto: string;
  conversation_id: string;
  client_name: string;
  client_phone: string | null;
  preview: string;
  organization: string;
  line_label: string | null;
  entregues: string[];
};

export function lerPayloadAlerta(payload: unknown): PayloadAlertaLead | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const texto = typeof p.texto === "string" ? p.texto.trim() : "";
  const conversationId = typeof p.conversation_id === "string" ? p.conversation_id : "";
  if (!texto || !conversationId) return null;
  const entregues = Array.isArray(p.entregues)
    ? p.entregues.filter((x): x is string => typeof x === "string")
    : [];
  return {
    texto,
    conversation_id: conversationId,
    client_name: typeof p.client_name === "string" && p.client_name.trim() ? p.client_name : "Cliente",
    client_phone: typeof p.client_phone === "string" && p.client_phone.trim() ? p.client_phone : null,
    preview: typeof p.preview === "string" ? p.preview : "",
    organization: typeof p.organization === "string" && p.organization.trim() ? p.organization : "CRM",
    line_label: typeof p.line_label === "string" && p.line_label.trim() ? p.line_label : null,
    entregues,
  };
}
