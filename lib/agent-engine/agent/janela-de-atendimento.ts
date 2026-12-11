/**
 * Horário de funcionamento do agente — a regra que a tela oferecia e ninguém lia.
 *
 * ## O defeito que este arquivo existe para consertar
 *
 * `TriggerEditor.tsx` mostra "Só atender em horário de funcionamento" com fuso,
 * início, fim e dias da semana, e grava tudo em
 * `ai_agent_versions.trigger_config.filters.business_hours`. O ÚNICO leitor
 * desse campo era `lib/ai/dispatcher/triggers.ts` — o dispatcher legado, que
 * hoje é NO-OP permanente (`app/api/v1/cron/agent-dispatcher/route.ts`). O
 * runtime vivo (`lib/agent-engine`) nunca soube que o campo existia.
 *
 * Resultado medido numa instalação real (2026-08-18): a versão publicada dizia
 * 08:00–18:00, seg–sex, e o agente respondia 21:55 de uma terça — porque nada
 * consultava a janela. Um controle que a tela oferece e o código ignora mente
 * para quem configurou; é o mesmo defeito que o `HANDOFF-followup-vivo.md`
 * cataloga como "o tempo adaptativo é decorativo".
 *
 * ## Por que ADIAR, e não descartar
 *
 * O dispatcher morto tratava "fora da janela" como `no_match`: a mensagem
 * simplesmente não era respondida, nunca. Aqui o turno é REAGENDADO para a
 * abertura da janela — quem escreveu às 22h é atendido às 8h, e não no
 * esquecimento. Silêncio permanente é o modo de falha que este repo já pagou
 * caro; a janela pode atrasar a resposta, não pode sumir com ela.
 *
 * ## Falha ABERTA, sempre
 *
 * `trigger_config` é jsonb livre: fuso inválido, horário torto, dias vazios,
 * shape estranho — tudo devolve `null` (sem janela), e sem janela o agente
 * responde. A direção segura aqui é o contrário da doutrina de tools: uma
 * config quebrada não pode virar mordaça.
 *
 * ## Grade, não prompt
 *
 * O horário mora neste campo, por agente. Ausente = atende a qualquer hora
 * (é o que já está publicado). Presente = a grade. Fim menor que início
 * atravessa a meia-noite e acaba no dia seguinte. Início igual ao fim
 * continua sem janela. `feriados: "fechar"` usa o calendário nacional
 * (`HOLIDAYS_BR_ISO`, 2026–2030); sem esse campo, feriado segue o dia da semana.
 */

import { HOLIDAYS_BR_ISO } from "@/lib/lgpd/holidays-br";

export interface FaixaDoDia {
  /** `HH:MM` local. */
  inicio: string;
  /** `HH:MM` local. Menor que `inicio` = atravessa a meia-noite e acaba no dia seguinte. */
  fim: string;
  /** O dia inteiro, da meia-noite à meia-noite. */
  diaInteiro?: boolean;
}

export interface JanelaDeAtendimento {
  /** IANA (`America/Sao_Paulo`). Inválido ⇒ a janela inteira é descartada. */
  timezone: string;
  /** `HH:MM` local. Resumo do primeiro dia, para quem ainda lê um intervalo só. */
  start: string;
  /** `HH:MM` local. Menor que `start` = a faixa atravessa a meia-noite. */
  end: string;
  /** 0=domingo … 6=sábado, sem repetição, ao menos um. */
  weekdays: number[];
  /**
   * Ausente ou `seguir` = feriado nacional obedece o dia da semana.
   * `fechar` = nesse dia o agente não atende, e a resposta espera o próximo dia aberto.
   * Quem já publicou sem este campo não muda.
   */
  feriados?: "seguir" | "fechar";
  /**
   * Grade por dia. Ausente = todos os `weekdays` usam `start`/`end`.
   * Cada dia pode ter horário diferente (semana à noite, sábado o dia inteiro).
   */
  dias?: Partial<Record<number, FaixaDoDia>>;
}

const FERIADOS_NACIONAIS = new Set(HOLIDAYS_BR_ISO);
const HORA_RX = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

function minutosDe(hhmm: string): number | null {
  const m = HORA_RX.exec(hhmm);
  if (m === null) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Extrai a janela de `trigger_config` (jsonb livre da versão publicada).
 * `null` = sem janela declarada OU declarada de forma que não dá para obedecer.
 */
/**
 * A grade da versão publicada vence. Se ela não tem horário, vale a grade
 * gravada no assistente (`config.grade_horario`) — inclusive quando ainda
 * não existe versão no ar. As duas ausentes = atende a qualquer hora.
 */
export function janelaEfetiva(triggerConfig: unknown, config: unknown): JanelaDeAtendimento | null {
  const daVersao = lerJanelaDeAtendimento(triggerConfig);
  if (daVersao) return daVersao;
  const grade =
    config && typeof config === "object"
      ? (config as { grade_horario?: unknown }).grade_horario
      : undefined;
  if (grade == null) return null;
  return lerJanelaDeAtendimento({ filters: { business_hours: grade } });
}

export function lerJanelaDeAtendimento(triggerConfig: unknown): JanelaDeAtendimento | null {
  if (typeof triggerConfig !== 'object' || triggerConfig === null) return null;
  const filters = (triggerConfig as { filters?: unknown }).filters;
  if (typeof filters !== 'object' || filters === null) return null;
  const bh = (filters as { business_hours?: unknown }).business_hours;
  if (typeof bh !== 'object' || bh === null) return null;

  const bruto = bh as {
    timezone?: unknown;
    start?: unknown;
    end?: unknown;
    weekdays?: unknown;
    feriados?: unknown;
    dias?: unknown;
  };
  if (typeof bruto.timezone !== 'string' || bruto.timezone.trim() === '') return null;
  if (typeof bruto.start !== 'string' || typeof bruto.end !== 'string') return null;

  const inicio = minutosDe(bruto.start);
  const fim = minutosDe(bruto.end);
  if (inicio === null || fim === null) return null;
  // Igual = faixa vazia. Recusar a janela inteira (falha aberta) é melhor do
  // que "fechado sempre". Fim MENOR que início atravessa a meia-noite.
  const faixaSimplesValida = inicio !== fim;

  const grade = lerDias(bruto.dias);
  const semana = diasDaSemana(bruto.weekdays);
  const ativos = grade ? Object.keys(grade).map(Number) : semana;
  if (ativos.length === 0) return null;
  if (!grade && !faixaSimplesValida) return null;

  try {
    relogioLocal(bruto.timezone, new Date());
  } catch {
    return null;
  }

  return {
    timezone: bruto.timezone,
    start: bruto.start,
    end: bruto.end,
    weekdays: [...ativos].sort((a, b) => a - b),
    ...(bruto.feriados === 'fechar' ? { feriados: 'fechar' as const } : {}),
    ...(grade ? { dias: grade } : {}),
  };
}

function diasDaSemana(weekdays: unknown): number[] {
  if (!Array.isArray(weekdays)) return [];
  return [
    ...new Set(
      weekdays.filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6),
    ),
  ];
}

function lerDias(bruto: unknown): JanelaDeAtendimento['dias'] | undefined {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return undefined;
  const dias: NonNullable<JanelaDeAtendimento['dias']> = {};
  for (const [chave, item] of Object.entries(bruto)) {
    const n = Number(chave);
    if (!Number.isInteger(n) || n < 0 || n > 6) continue;
    if (typeof item !== 'object' || item === null) continue;
    const faixa = item as { inicio?: unknown; fim?: unknown; diaInteiro?: unknown };
    if (faixa.diaInteiro === true) {
      dias[n] = { inicio: '00:00', fim: '23:59', diaInteiro: true };
      continue;
    }
    if (typeof faixa.inicio !== 'string' || typeof faixa.fim !== 'string') continue;
    const inicio = minutosDe(faixa.inicio);
    const fim = minutosDe(faixa.fim);
    if (inicio === null || fim === null || inicio === fim) continue;
    dias[n] = { inicio: faixa.inicio, fim: faixa.fim };
  }
  return Object.keys(dias).length > 0 ? dias : undefined;
}

/** Dia da semana (0–6), minutos e a data civil NO FUSO da janela. */
function relogioLocal(
  timezone: string,
  agora: Date,
): { dia: number; minutos: number; iso: string } {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour12: false,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(agora);

  const valor = (tipo: Intl.DateTimeFormatPartTypes): string =>
    partes.find((p) => p.type === tipo)?.value ?? '';

  const DIAS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dia = DIAS[valor('weekday')] ?? 0;
  // 24 é a meia-noite em algumas ICUs com hour12:false — normaliza para 0.
  const hora = Number(valor('hour')) % 24;
  return {
    dia,
    minutos: hora * 60 + Number(valor('minute')),
    iso: `${valor('year')}-${valor('month')}-${valor('day')}`,
  };
}

function partesDaData(iso: string): { ano: number; mes: number; dia: number } | null {
  const pedacos = iso.split('-');
  const ano = Number(pedacos[0]);
  const mes = Number(pedacos[1]);
  const dia = Number(pedacos[2]);
  if (!Number.isFinite(ano) || !Number.isFinite(mes) || !Number.isFinite(dia)) return null;
  return { ano, mes, dia };
}

function isoAnterior(iso: string): string {
  const partes = partesDaData(iso);
  if (partes === null) return iso;
  const data = new Date(Date.UTC(partes.ano, partes.mes - 1, partes.dia));
  data.setUTCDate(data.getUTCDate() - 1);
  const m = String(data.getUTCMonth() + 1).padStart(2, '0');
  const d = String(data.getUTCDate()).padStart(2, '0');
  return `${data.getUTCFullYear()}-${m}-${d}`;
}

interface FaixaResolvida {
  inicio: number;
  fim: number;
  cruza: boolean;
  inteiro: boolean;
}

function faixaDoDia(janela: JanelaDeAtendimento, dia: number): FaixaResolvida | null {
  if (janela.dias && Object.keys(janela.dias).length > 0) {
    const item = janela.dias[dia];
    if (!item) return null;
    if (item.diaInteiro) return { inicio: 0, fim: 24 * 60, cruza: false, inteiro: true };
    const inicio = minutosDe(item.inicio);
    const fim = minutosDe(item.fim);
    if (inicio === null || fim === null || inicio === fim) return null;
    return { inicio, fim, cruza: fim < inicio, inteiro: false };
  }
  if (!janela.weekdays.includes(dia)) return null;
  const inicio = minutosDe(janela.start);
  const fim = minutosDe(janela.end);
  if (inicio === null || fim === null || inicio === fim) return null;
  return { inicio, fim, cruza: fim < inicio, inteiro: false };
}

/** `proprio` = a faixa deste dia. `resto` = só a madrugada que veio do dia anterior. */
function cobre(faixa: FaixaResolvida, minutos: number, modo: 'proprio' | 'resto'): boolean {
  if (faixa.inteiro) return modo === 'proprio';
  if (!faixa.cruza) {
    return modo === 'proprio' && minutos >= faixa.inicio && minutos < faixa.fim;
  }
  if (modo === 'proprio') return minutos >= faixa.inicio;
  return minutos < faixa.fim;
}

function abertaNesteInstante(
  janela: JanelaDeAtendimento,
  local: { dia: number; minutos: number; iso: string },
): boolean {
  const fechaFeriado = janela.feriados === 'fechar';
  if (fechaFeriado && FERIADOS_NACIONAIS.has(local.iso)) return false;

  const hoje = faixaDoDia(janela, local.dia);
  if (hoje && cobre(hoje, local.minutos, 'proprio')) return true;

  const ontem = isoAnterior(local.iso);
  if (fechaFeriado && FERIADOS_NACIONAIS.has(ontem)) return false;
  const partesOntem = partesDaData(ontem);
  if (partesOntem === null) return false;
  const diaOntem = new Date(Date.UTC(partesOntem.ano, partesOntem.mes - 1, partesOntem.dia)).getUTCDay();
  const faixaOntem = faixaDoDia(janela, diaOntem);
  return Boolean(faixaOntem && cobre(faixaOntem, local.minutos, 'resto'));
}

/**
 * `null` = a janela está ABERTA agora (o turno segue). Caso contrário, quantos
 * milissegundos faltam para a próxima abertura — sempre > 0.
 *
 * ponytail: a conta é feita em minutos de relógio de parede, então uma virada de
 * horário de verão dentro do intervalo desloca o alvo em até 1h (o job acorda,
 * reavalia e reagenda — a janela nunca é pulada, só reconferida). Brasil não tem
 * DST hoje; se algum fuso de cliente tiver e a hora importar, o upgrade é somar
 * o offset do dia-alvo, não uma biblioteca inteira.
 */
export function msAteAJanelaAbrir(janela: JanelaDeAtendimento, agora: Date): number | null {
  let local: { dia: number; minutos: number; iso: string };
  try {
    local = relogioLocal(janela.timezone, agora);
  } catch {
    return null; // falha aberta
  }

  if (abertaNesteInstante(janela, local)) return null;

  // Minuto a minuto, no máximo oito dias. Cobre fim de semana, feriado e a
  // faixa que atravessa a meia-noite sem precisar de um caso por formato.
  for (let minuto = 1; minuto <= 8 * 24 * 60; minuto += 1) {
    let proximo: { dia: number; minutos: number; iso: string };
    try {
      proximo = relogioLocal(janela.timezone, new Date(agora.getTime() + minuto * 60_000));
    } catch {
      return null;
    }
    if (abertaNesteInstante(janela, proximo)) return minuto * 60_000;
  }

  return null;
}
