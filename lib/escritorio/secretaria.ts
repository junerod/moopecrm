/**
 * Secretaria do escritório — só fora do expediente, só consulta presencial.
 *
 * A janela normal do agente (`business_hours`) significa o contrário: fala
 * DENTRO do horário e adia o resto para a manhã. Este modo é o inverso, e
 * só existe quando o escritório liga o interruptor. Locadora, clínica e
 * qualquer agente sem o flag seguem a janela de sempre.
 */
import { isHolidayBR } from "@/lib/lgpd/holidays-br";

export const NOME_AGENTE_SECRETARIA = "Secretaria do escritório";

/** Qualidade boa e conta menor que o Sonnet. Troca na ficha do agente, se quiser. */
export const MODELO_DA_SECRETARIA = "anthropic/claude-haiku-4-5";

export const MODELOS_BARATOS_COM_QUALIDADE = [
  "anthropic/claude-haiku-4-5",
  "openai/gpt-4o-mini",
] as const;

export interface Expediente {
  timezone: string;
  /** `HH:MM` no fuso do expediente. */
  start: string;
  end: string;
  /** 0=domingo … 6=sábado. */
  weekdays: number[];
}

export const EXPEDIENTE_PADRAO: Expediente = {
  timezone: "America/Sao_Paulo",
  start: "08:00",
  end: "18:00",
  weekdays: [1, 2, 3, 4, 5],
};

export interface CidadeDaAgenda {
  nome: string;
  advogadoUserId: string | null;
}

export interface ConfigDaSecretaria {
  agenteLigado: boolean;
  expediente: Expediente;
  cidades: CidadeDaAgenda[];
  secretariaUserId: string | null;
}

export type DestinoDaConsulta = "advogado" | "secretaria";

export type DecisaoDoDono =
  | { ok: true; ownerUserId: string; destino: DestinoDaConsulta; cidade: string }
  | { ok: false; motivo: "cidade_desconhecida" | "sem_quem_atenda"; cidades: string[] };

const HORA = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

function minutosDe(hhmm: string): number | null {
  const m = HORA.exec(hhmm);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function normalizarCidade(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();
}

function relogio(timezone: string, agora: Date): { dia: number; minutos: number } {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour12: false,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(agora);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? "";
  const dias: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dia: dias[valor("weekday")] ?? 0, minutos: (Number(valor("hour")) % 24) * 60 + Number(valor("minute")) };
}

function expedienteValido(expediente: Expediente): { inicio: number; fim: number } | null {
  const inicio = minutosDe(expediente.start);
  const fim = minutosDe(expediente.end);
  if (inicio === null || fim === null || fim <= inicio) return null;
  if (!expediente.weekdays.length) return null;
  return { inicio, fim };
}

/**
 * True quando a secretaria automática PODE falar: noite, fim de semana
 * ou feriado nacional. No meio do expediente comercial, quem fala é gente.
 */
export function secretariaPodeFalar(
  agora: Date,
  expediente: Expediente = EXPEDIENTE_PADRAO,
  ehFeriado: (d: Date) => boolean = isHolidayBR,
): boolean {
  if (ehFeriado(agora)) return true;
  const faixa = expedienteValido(expediente);
  if (!faixa) return true;
  let local: { dia: number; minutos: number };
  try {
    local = relogio(expediente.timezone, agora);
  } catch {
    return true;
  }
  const diaDeGente = expediente.weekdays.includes(local.dia);
  const dentro = local.minutos >= faixa.inicio && local.minutos < faixa.fim;
  return !(diaDeGente && dentro);
}

/** `null` = pode falar agora. Senão, milissegundos até o expediente acabar. */
export function msAteASecretariaPoderFalar(
  expediente: Expediente,
  agora: Date,
  ehFeriado: (d: Date) => boolean = isHolidayBR,
): number | null {
  if (secretariaPodeFalar(agora, expediente, ehFeriado)) return null;
  const faixa = expedienteValido(expediente);
  if (!faixa) return null;
  let local: { dia: number; minutos: number };
  try {
    local = relogio(expediente.timezone, agora);
  } catch {
    return null;
  }
  const minutos = faixa.fim - local.minutos;
  if (minutos <= 0) return null;
  return minutos * 60_000;
}

export function lerExpedienteDoTrigger(triggerConfig: unknown): Expediente | null {
  if (typeof triggerConfig !== "object" || triggerConfig === null) return null;
  const filters = (triggerConfig as { filters?: unknown }).filters;
  if (typeof filters !== "object" || filters === null) return null;
  const flag = (filters as { secretaria_fora_do_expediente?: unknown }).secretaria_fora_do_expediente;
  if (flag === true) return EXPEDIENTE_PADRAO;
  if (typeof flag !== "object" || flag === null) return null;
  const bruto = flag as Partial<Expediente>;
  const expediente: Expediente = {
    timezone: typeof bruto.timezone === "string" && bruto.timezone.trim() ? bruto.timezone : EXPEDIENTE_PADRAO.timezone,
    start: typeof bruto.start === "string" ? bruto.start : EXPEDIENTE_PADRAO.start,
    end: typeof bruto.end === "string" ? bruto.end : EXPEDIENTE_PADRAO.end,
    weekdays: Array.isArray(bruto.weekdays)
      ? bruto.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
      : EXPEDIENTE_PADRAO.weekdays,
  };
  return expedienteValido(expediente) ? expediente : null;
}

/**
 * Advogado da cidade, se houver. Sem advogado na cidade, a secretaria
 * recebe para distribuir. Cidade fora da lista, com lista publicada,
 * volta para a pessoa escolher de novo.
 */
export function decidirDono(
  cidadeInformada: string,
  cidades: CidadeDaAgenda[],
  secretariaUserId: string | null,
): DecisaoDoDono {
  const pedido = normalizarCidade(cidadeInformada);
  const nomes = cidades.map((c) => c.nome).filter((n) => n.trim().length > 0);
  if (!pedido) {
    return { ok: false, motivo: nomes.length ? "cidade_desconhecida" : "sem_quem_atenda", cidades: nomes };
  }
  const achou = cidades.find((c) => normalizarCidade(c.nome) === pedido);
  if (achou?.advogadoUserId) {
    return { ok: true, ownerUserId: achou.advogadoUserId, destino: "advogado", cidade: achou.nome };
  }
  if (achou && secretariaUserId) {
    return { ok: true, ownerUserId: secretariaUserId, destino: "secretaria", cidade: achou.nome };
  }
  if (!achou && cidades.length === 0 && secretariaUserId) {
    return { ok: true, ownerUserId: secretariaUserId, destino: "secretaria", cidade: cidadeInformada.trim() };
  }
  if (!achou && cidades.length > 0) {
    return { ok: false, motivo: "cidade_desconhecida", cidades: nomes };
  }
  return { ok: false, motivo: "sem_quem_atenda", cidades: nomes };
}

export function resumoDuasLinhas(texto: string): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (!limpo) return "";
  const corte = limpo.slice(0, 180);
  if (corte.length <= 90) return corte;
  const meio = corte.lastIndexOf(" ", 90);
  const quebra = meio > 40 ? meio : 90;
  return `${corte.slice(0, quebra).trim()}\n${corte.slice(quebra).trim()}`.trim();
}

export function fichaDoCompromisso(entrada: {
  cidade: string;
  destino: DestinoDaConsulta;
  telefone: string | null;
  documento: string | null;
  tipo: string | null;
  assunto: string;
}): string {
  const linhas = [
    "Marcado pela secretaria do CRM, fora do expediente. Presencial.",
    `Cidade: ${entrada.cidade}`,
    entrada.destino === "advogado"
      ? "Quem atende: advogado desta cidade."
      : "Quem atende: secretaria distribui o horário.",
    entrada.telefone ? `WhatsApp: ${entrada.telefone}` : "WhatsApp: o número da conversa.",
    entrada.documento ? `Documento: ${entrada.documento}` : "Documento: não informado.",
    entrada.tipo ? `Tipo: ${entrada.tipo}` : null,
    "Assunto:",
    resumoDuasLinhas(entrada.assunto) || "A pessoa não detalhou.",
  ].filter((l): l is string => Boolean(l));
  return linhas.join("\n").slice(0, 2000);
}

export function textoDoAviso(entrada: {
  assunto: string;
  detalhe: string;
}): string {
  return [`Movimento no escritório`, entrada.assunto, entrada.detalhe].filter(Boolean).join("\n").slice(0, 500);
}

const CONFIG_VAZIA: ConfigDaSecretaria = {
  agenteLigado: false,
  expediente: EXPEDIENTE_PADRAO,
  cidades: [],
  secretariaUserId: null,
};

export function lerConfigDaSecretaria(settings: unknown): ConfigDaSecretaria {
  const bag = settings && typeof settings === "object" ? (settings as Record<string, unknown>) : {};
  const bruto = bag.escritorio;
  if (!bruto || typeof bruto !== "object") return CONFIG_VAZIA;
  const box = bruto as Record<string, unknown>;
  const expedienteBruto = box.expediente;
  const expediente =
    lerExpedienteDoTrigger({ filters: { secretaria_fora_do_expediente: expedienteBruto ?? true } }) ??
    EXPEDIENTE_PADRAO;
  const cidades = Array.isArray(box.cidades)
    ? box.cidades.flatMap((c) => {
        if (!c || typeof c !== "object") return [];
        const nome = (c as { nome?: unknown }).nome;
        const adv = (c as { advogado_user_id?: unknown }).advogado_user_id;
        if (typeof nome !== "string" || !nome.trim()) return [];
        return [{ nome: nome.trim(), advogadoUserId: typeof adv === "string" && adv ? adv : null }];
      })
    : [];
  const secretaria = box.secretaria_user_id;
  return {
    agenteLigado: box.agente_ligado === true,
    expediente,
    cidades,
    secretariaUserId: typeof secretaria === "string" && secretaria ? secretaria : null,
  };
}

export function gravarConfigDaSecretaria(
  settings: unknown,
  config: ConfigDaSecretaria,
): Record<string, unknown> {
  const bag =
    settings && typeof settings === "object" ? { ...(settings as Record<string, unknown>) } : {};
  bag.escritorio = {
    agente_ligado: config.agenteLigado,
    expediente: config.expediente,
    cidades: config.cidades.map((c) => ({
      nome: c.nome,
      advogado_user_id: c.advogadoUserId,
    })),
    secretaria_user_id: config.secretariaUserId,
    modelo: MODELO_DA_SECRETARIA,
  };
  return bag;
}

export function escolherModeloBarato(
  modelos: Array<{ model_id: string; supports_tools?: boolean | null }>,
): string | null {
  const comFerramenta = modelos.filter((m) => m.supports_tools !== false);
  for (const id of MODELOS_BARATOS_COM_QUALIDADE) {
    if (comFerramenta.some((m) => m.model_id === id)) return id;
  }
  return comFerramenta[0]?.model_id ?? null;
}

export const PROMPT_DA_SECRETARIA = [
  "Você é a secretaria do escritório, trabalhando fora do expediente. Não é advogada.",
  "Não dê parecer, não comente processo, prazo, decisão, jurisprudência, estratégia nem honorário.",
  "Não prometa resultado. Se a pessoa pedir opinião jurídica, diga que a equipe retoma no horário de atendimento e ofereça marcar uma consulta presencial.",
  "O único assunto que você resolve é marcar consulta presencial. Nunca marque online, vídeo, telefone ou WhatsApp como forma de atendimento.",
  "Pergunte a cidade em que a pessoa quer ser atendida. Sem cidade, não ofereça horário.",
  "Pergunte o assunto em uma ou duas frases, o dia e o horário. Se ela quiser, peça CPF ou CNPJ. Se não quiser informar, marque mesmo assim.",
  "Antes de oferecer horário, chame crm_find_free_slots. Ao confirmar, chame crm_book_appointment com a cidade, o resumo e o documento se houver.",
  "Se o horário cair com a secretaria e não com um advogado, diga que a secretaria confirma quem atende. Não invente o nome de um advogado.",
  "Se não houver vaga, não invente horário. Diga que a equipe confirma no próximo expediente.",
  "Fale curto, em português, como quem anota um recado.",
].join("\n");

export const AJUDA_DOS_INDICADORES = {
  fila: "Conversas abertas que ainda não têm responsável. É a fila de agora, não dos últimos 7 dias.",
  espera:
    "Há quanto tempo a conversa sem responsável mais antiga está esperando. Um número de meses aqui costuma ser conversa antiga que ninguém assumiu, não um cliente no telefone agora.",
  esperaRecente:
    "A espera mais antiga entre as conversas que chegaram nos últimos 7 dias. É o pulso de agora. A espera geral, ao lado, inclui o que ficou parado.",
  paradas:
    "Conversas sem responsável cuja última mensagem do cliente tem mais de 7 dias. Vale uma limpeza: assumir, responder ou encerrar.",
  primeira:
    "Média do tempo até a primeira resposta de uma pessoa, nas respostas que aconteceram no período escolhido. A resposta da secretaria automática não entra nesta conta.",
  abertas: "Todas as conversas que ainda não foram encerradas, com ou sem responsável.",
  novos: "Clientes criados no período escolhido (Hoje, 7 dias ou 30 dias).",
  abertos: "Casos que ainda não foram contratados nem encerrados. É uma foto de agora, não do período.",
  semPasso: "Casos abertos sem um próximo passo escrito. Não é atraso: é falta de combinação.",
  atrasadas:
    "Próximos passos com data vencida. Um compromisso de agenda que já passou fica na faixa da agenda, não neste número.",
  ganhos: "No escritório, é quem contratou no período. Em outros negócios, é o ganho do funil.",
  perdidos: "No escritório, é quem não contratou no período.",
  conversao: "Contratados divididos por contratados mais não contratados, no período. Sem fechamento, fica sem percentual.",
  ia: "Chamadas da inteligência no período e o custo conhecido, em dólar. O modelo da secretaria é o mais leve que ainda usa ferramentas.",
  facejus:
    "Avisos que o CRM mandou ao Facejus no período: conversa aberta, mudança de coluna, telefone e consulta marcada.",
  campanhaExecutadas: "Campanhas que rodaram no período escolhido.",
  campanhaEnviados: "Mensagens que a campanha chegou a enviar.",
  campanhaRespostas: "Pessoas que responderam depois do envio da campanha.",
  campanhaLeads: "Clientes novos ligados a uma campanha do período.",
  campanhaOptout: "Pessoas que pediram para parar de receber mensagem.",
  campanhaGanhos: "Contratações ligadas a uma campanha, no período.",
  campanhaPerdas: "Casos não contratados ligados a uma campanha, no período.",
  campanhaReceita: "Valor dos casos contratados que vieram de campanha, no período.",
} as const;
