import { formatCentsUSD } from "@/lib/money";

/**
 * "Se continuar assim, o mês fecha em quanto."
 *
 * Só usa os dias do mês de `hoje` que já estão na série. Dia futuro não entra,
 * e dia de outro mês também não — senão um filtro de 90 dias infla o ritmo.
 */

export interface ProjecaoDoMes {
  diasNoMes: number;
  /** Dias deste mês, até hoje, que a série realmente traz. */
  diasMedidos: number;
  gastoNoMesCents: number;
  ritmoDiaCents: number;
  fechamentoCents: number;
}

export function projetarMes(
  serie: ReadonlyArray<{ day: string; value: number }>,
  hoje: Date,
): ProjecaoDoMes {
  const ano = hoje.getUTCFullYear();
  const mes = hoje.getUTCMonth();
  const prefixo = `${ano}-${String(mes + 1).padStart(2, "0")}-`;
  const diasNoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const diaDeHoje = hoje.getUTCDate();
  let gasto = 0;
  let diasComDado = 0;
  for (const ponto of serie) {
    if (!ponto.day.startsWith(prefixo)) continue;
    const dia = Number(ponto.day.slice(8, 10));
    if (!Number.isFinite(dia) || dia < 1 || dia > diaDeHoje) continue;
    gasto += ponto.value;
    diasComDado += 1;
  }
  const ritmo = diasComDado > 0 ? gasto / diasComDado : 0;
  return {
    diasNoMes,
    diasMedidos: diasComDado,
    gastoNoMesCents: gasto,
    ritmoDiaCents: ritmo,
    fechamentoCents: Math.round(ritmo * diasNoMes),
  };
}

export type NivelDeAlerta = "nenhum" | "atencao" | "alto";
export type ModoDeAlerta = "off" | "avisar" | "bloquear";

/**
 * Sem teto não há alerta: inventar um número faria a tela gritar sem a pessoa
 * ter escolhido limite. Com teto, o limiar é o mesmo do orçamento.
 */
export function alertaDeGasto(input: {
  fechamentoCents: number;
  tetoCents: number;
  limiarPct: number;
}): NivelDeAlerta {
  if (!(input.tetoCents > 0)) return "nenhum";
  if (input.fechamentoCents >= input.tetoCents) return "alto";
  const limiar = input.tetoCents * (input.limiarPct / 100);
  if (input.fechamentoCents >= limiar) return "atencao";
  return "nenhum";
}

function fraseDoModo(modo: ModoDeAlerta): string {
  if (modo === "bloquear") return "A IA para de responder ao chegar no limite.";
  if (modo === "avisar") return "A Central avisa ao chegar no limite. A IA continua respondendo.";
  return "O limite está desligado: a IA continua respondendo e a Central não avisa.";
}

/**
 * O texto que a tela de Uso mostra. Sem teto não há alarme — só a conta.
 * Com teto, o alarme aparece mesmo com o modo desligado, para a pessoa ver
 * que o número cresce e que ninguém vai ser avisado.
 */
export function textoDoAlerta(input: {
  projecao: ProjecaoDoMes;
  tetoCents: number;
  limiarPct: number;
  modo: ModoDeAlerta;
  semPreco: number;
}): { nivel: NivelDeAlerta; titulo: string; corpo: string } {
  const nivel = alertaDeGasto({
    fechamentoCents: input.projecao.fechamentoCents,
    tetoCents: input.tetoCents,
    limiarPct: input.limiarPct,
  });
  const fecha = formatCentsUSD(input.projecao.fechamentoCents);
  const teto = formatCentsUSD(input.tetoCents);
  const furo =
    input.semPreco > 0
      ? " Há chamadas sem preço conhecido; o número mostrado é menor do que a fatura."
      : "";
  if (!(input.tetoCents > 0)) {
    return {
      nivel,
      titulo: "Projeção do mês",
      corpo: `Neste ritmo o mês fecha em ${fecha}. Sem um limite, a IA não para e ninguém é avisado.${furo}`,
    };
  }
  if (nivel === "alto") {
    return {
      nivel,
      titulo: "O mês passa do limite",
      corpo: `Neste ritmo o mês fecha em ${fecha}, acima do limite de ${teto}. ${fraseDoModo(input.modo)}${furo}`,
    };
  }
  if (nivel === "atencao") {
    return {
      nivel,
      titulo: "O mês caminha para o aviso",
      corpo: `Neste ritmo o mês fecha em ${fecha}. O aviso está em ${input.limiarPct}% do limite de ${teto}. ${fraseDoModo(input.modo)}${furo}`,
    };
  }
  return {
    nivel,
    titulo: "Dentro do limite",
    corpo: `Neste ritmo o mês fecha em ${fecha}, abaixo do limite de ${teto}.${furo}`,
  };
}
