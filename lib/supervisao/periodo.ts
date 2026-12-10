export type PeriodoPronto = "hoje" | "7d" | "30d";

/** Períodos do início do gestor. O parceiro continua só com PeriodoPronto. */
export type PeriodoDoGestor = PeriodoPronto | "este_mes" | "mes_passado" | "intervalo";

const FUSO = "America/Sao_Paulo";
const DIA = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_DIAS = 366;

export function janelaDoPeriodo(
  periodo: PeriodoPronto | "este_mes" | "mes_passado",
  agora: Date = new Date(),
): { from: Date; to: Date } {
  const to = agora;
  const from = new Date(agora.getTime());
  if (periodo === "hoje") {
    from.setHours(0, 0, 0, 0);
  } else if (periodo === "7d") {
    from.setTime(agora.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (periodo === "30d") {
    from.setTime(agora.getTime() - 30 * 24 * 60 * 60 * 1000);
  } else if (periodo === "este_mes") {
    const { ano, mes } = dataCivil(agora);
    return { from: meiaNoite(ano, mes, 1), to };
  } else {
    const { ano, mes } = dataCivil(agora);
    const anterior = mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 };
    const inicioDeste = meiaNoite(ano, mes, 1);
    return {
      from: meiaNoite(anterior.ano, anterior.mes, 1),
      to: new Date(inicioDeste.getTime() - 1),
    };
  }
  return { from, to };
}

export function ehPeriodoPronto(v: string | null | undefined): v is PeriodoPronto {
  return v === "hoje" || v === "7d" || v === "30d";
}

export function ehPeriodoDoGestor(v: string | null | undefined): v is PeriodoDoGestor {
  return ehPeriodoPronto(v) || v === "este_mes" || v === "mes_passado" || v === "intervalo";
}

/** De/até no calendário de Brasília. O fim do dia entra. O futuro é cortado em agora. */
export function janelaDoIntervalo(
  de: string | null | undefined,
  ate: string | null | undefined,
  agora: Date = new Date(),
): { from: Date; to: Date } | { erro: string } {
  const inicio = diaCivil(de);
  const fim = diaCivil(ate);
  if (!inicio || !fim) return { erro: "Informe o começo e o fim da data." };
  const from = meiaNoite(inicio.ano, inicio.mes, inicio.dia);
  const depois = meiaNoite(...diaSeguinte(fim.ano, fim.mes, fim.dia));
  if (Number.isNaN(from.getTime()) || Number.isNaN(depois.getTime())) {
    return { erro: "Data inválida." };
  }
  if (from.getTime() >= depois.getTime()) return { erro: "O começo precisa ser antes do fim." };
  if (from.getTime() > agora.getTime()) return { erro: "O período ainda não começou." };
  const to = new Date(Math.min(depois.getTime() - 1, agora.getTime()));
  const dias = (to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000);
  if (dias > MAX_DIAS) return { erro: "O período pode ter no máximo um ano." };
  return { from, to };
}

export function rotuloDaJanela(from: Date, to: Date): string {
  const fmt = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "short",
  });
  return `${fmt.format(from)} – ${fmt.format(to)}, horário de Brasília`;
}

function dataCivil(agora: Date): { ano: number; mes: number; dia: number } {
  const texto = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
  const partes = diaCivil(texto);
  if (!partes) return { ano: agora.getFullYear(), mes: agora.getMonth() + 1, dia: agora.getDate() };
  return partes;
}

function diaCivil(valor: string | null | undefined): { ano: number; mes: number; dia: number } | null {
  const casa = DIA.exec(valor ?? "");
  if (!casa) return null;
  const ano = Number(casa[1]);
  const mes = Number(casa[2]);
  const dia = Number(casa[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  return { ano, mes, dia };
}

function meiaNoite(ano: number, mes: number, dia: number): Date {
  const m = String(mes).padStart(2, "0");
  const d = String(dia).padStart(2, "0");
  return new Date(`${ano}-${m}-${d}T00:00:00-03:00`);
}

function diaSeguinte(ano: number, mes: number, dia: number): [number, number, number] {
  const seguinte = new Date(Date.UTC(ano, mes - 1, dia + 1));
  return [seguinte.getUTCFullYear(), seguinte.getUTCMonth() + 1, seguinte.getUTCDate()];
}
