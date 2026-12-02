import type { AssessorContact } from "./config";

/**
 * "ligar alerta lead" / "desligar alerta lead" no WhatsApp do Assessor.
 * Desligar só para o aviso. Não tira a pessoa do Assessor.
 *
 * Consulta: o CRM classifica a frase. O Assessor pode mandar o enum
 * (`consulta`) ou o texto cru do Zap (`text`) — a regra vive aqui uma vez só.
 */

export type LadoDoAlerta = "on" | "off";
export type KindDoAlerta = "lead" | "resposta";

export const CONSULTAS_CRM = [
  "resumo",
  "dia",
  "novos",
  "semana",
  "iniciados",
  "abertos",
  "ganhos",
  "perdidos",
  "fila",
  "funil",
  "respostas",
] as const;

export type ConsultaCrm = (typeof CONSULTAS_CRM)[number];

/** O que a tela do Meu Assessor mostra. Cada `fala` tem de passar em `fraseConsultaCrm`. */
export const EXEMPLOS_DE_CONSULTA: { kind: ConsultaCrm; fala: string; oQueFaz: string }[] = [
  { kind: "resumo", fala: "resumo", oQueFaz: "Painel do dia: novos, iniciados, abertos, ganhos, fila e funil." },
  { kind: "resumo", fala: "painel", oQueFaz: "O mesmo painel, em números." },
  { kind: "dia", fala: "leads do dia", oQueFaz: "Leads criados hoje." },
  { kind: "novos", fala: "quantos leads novos", oQueFaz: "Quantos leads novos hoje, com a lista." },
  { kind: "iniciados", fala: "quantos iniciados", oQueFaz: "Conversas que começaram hoje." },
  { kind: "semana", fala: "leads da semana", oQueFaz: "Leads criados nos últimos 7 dias." },
  { kind: "abertos", fala: "leads abertos", oQueFaz: "Negócios ainda no funil." },
  { kind: "funil", fala: "como está o funil", oQueFaz: "Quantos em cada etapa." },
  { kind: "ganhos", fala: "ganhos de hoje", oQueFaz: "Fechados hoje." },
  { kind: "perdidos", fala: "perdidos de hoje", oQueFaz: "Perdidos hoje." },
  { kind: "fila", fala: "fila", oQueFaz: "Conversas sem dono, esperando atendimento." },
  { kind: "respostas", fala: "quem respondeu hoje", oQueFaz: "Quem falou no Zap hoje." },
];

export function normalizarFrase(text: string): string {
  return String(text || "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function fraseAlertaLead(text: string): { kind: KindDoAlerta; lado: LadoDoAlerta } | null {
  const t = normalizarFrase(text);
  if (!t || t.length > 48) return null;
  const liga = /^(ligar|liga|ativar|ativa)\s+/;
  const desliga = /^(desligar|desliga|desativar|desativa)\s+/;
  if (/^(ligar|liga|ativar|ativa)\s+alerta\s+respostas?$/.test(t)) return { kind: "resposta", lado: "on" };
  if (/^(desligar|desliga|desativar|desativa)\s+alerta\s+respostas?$/.test(t)) {
    return { kind: "resposta", lado: "off" };
  }
  if (liga.test(t) && /^((ligar|liga|ativar|ativa)\s+alerta\s+leads?)$/.test(t)) {
    return { kind: "lead", lado: "on" };
  }
  if (desliga.test(t) && /alerta\s+leads?$/.test(t) && !/resposta/.test(t)) {
    return { kind: "lead", lado: "off" };
  }
  return null;
}

function nucleoDaConsulta(t: string): string {
  return t
    .replace(/^(me (da|mostra|manda|passa) |quero |preciso (de |do |da )?|gera |gerar |mostra |mostrar |manda |mandar )/, "")
    .replace(/^(o |a |os |as |um |uma )/, "")
    .replace(/^(quantos?|quantas?|qtos?|qtd[ea]?) (de |do |da |dos |das )?/, "")
    .replace(/ (por favor|pf|pfv)$/, "")
    .replace(/ temos( hoje)?$/, "")
    .replace(/[?!.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const REGRAS_DE_CONSULTA: { kind: ConsultaCrm; re: RegExp }[] = [
  { kind: "respostas", re: /^(quem (respondeu|falou)( hoje)?|respostas( de hoje)?|leads? que responderam)$/ },
  { kind: "funil", re: /^(como esta o funil|painel do funil|funil|etapas|por etapa|quadro)$/ },
  { kind: "resumo", re: /^(resumo( (do |da )?(crm|dia|hoje))?|painel( (do |da )?(crm|dia|hoje))?|como (esta|estamos)( o crm)?|situacao( do crm)?|numeros)$/ },
  { kind: "semana", re: /^(leads?|clientes?) da semana$/ },
  { kind: "iniciados", re: /^(iniciados?|atendimentos?( iniciados?)?|conversas? (iniciadas?|novas?))( (de hoje|hoje))?$/ },
  { kind: "novos", re: /^(leads?|clientes?) novos?( (de hoje|do dia|hoje))?$/ },
  { kind: "novos", re: /^(novos?( leads?)?)( (de hoje|do dia|hoje))?$/ },
  { kind: "dia", re: /^(leads?|clientes?) (do dia|de hoje|hoje)$/ },
  { kind: "abertos", re: /^(leads?|funil|oportunidades?) abertos?$|^em aberto$|^abertos$/ },
  { kind: "ganhos", re: /^(ganhos?|fechados?|vendidos?)( (de hoje|do dia|hoje))?$/ },
  { kind: "perdidos", re: /^(perdidos?|perdas?)( (de hoje|do dia|hoje))?$/ },
  { kind: "fila", re: /^(fila( de atendimento)?|na fila|esperando)$/ },
];

export function fraseConsultaCrm(text: string): ConsultaCrm | null {
  if (fraseAlertaLead(text)) return null;
  const t = normalizarFrase(text);
  if (!t || t.length > 80) return null;
  const nucleo = nucleoDaConsulta(t);
  if (!nucleo) return null;
  for (const regra of REGRAS_DE_CONSULTA) {
    if (regra.re.test(nucleo)) return regra.kind;
  }
  return null;
}

export function ehConsultaCrm(valor: string): valor is ConsultaCrm {
  return (CONSULTAS_CRM as readonly string[]).includes(valor);
}

/** Enum explícito ganha; senão classifica o texto do Zap. */
export function resolverConsultaDoAssessor(entrada: {
  consulta?: string | null;
  text?: string | null;
}): ConsultaCrm | null {
  const direto = entrada.consulta?.trim();
  if (direto && ehConsultaCrm(direto)) return direto;
  if (entrada.text) return fraseConsultaCrm(entrada.text);
  return null;
}

function nucleo(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  if (d.length === 11 && d[2] === "9") d = d.slice(0, 2) + d.slice(3);
  return d;
}

/** Compara DDD+número, com ou sem o 55 e com ou sem o nono dígito. */
export function mesmoTelefone(a: string, b: string): boolean {
  const na = nucleo(a);
  const nb = nucleo(b);
  return na.length >= 10 && na === nb;
}

/** Liga ou desliga o alerta só de quem mandou a frase. Os outros contatos ficam. */
export function aplicarAlertaNoContato(
  contacts: AssessorContact[],
  phone: string,
  kind: KindDoAlerta,
  enabled: boolean,
): AssessorContact[] {
  return contacts.map((c) => {
    if (!mesmoTelefone(c.phone, phone)) return c;
    if (kind === "resposta") return { ...c, replyEnabled: enabled };
    return { ...c, leadEnabled: enabled };
  });
}
