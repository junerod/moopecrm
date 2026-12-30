/**
 * O retrato que a Análise trava antes de o modelo falar.
 *
 * Os números vêm de `carregarKpisDeSupervisao`. Esta função só redige.
 * O funil é o que está aberto agora — o período não o refiltra.
 */

export type PeriodoDoRetrato = "hoje" | "7d" | "30d";

export interface RetratoDaOperacao {
  periodo: PeriodoDoRetrato;
  fila: number;
  conversasAbertas: number;
  semProximaAcao: number;
  atrasadas: number;
  leadsNovos: number;
  ganhos: number;
  perdidos: number;
  funil: ReadonlyArray<{ etapa: string; quantidade: number }>;
  clientesMoope?: {
    confirmado: number;
    possivel: number;
    ambiguo: number;
    nao: number;
    indisponivel: number;
    amostra: number;
    teto: boolean;
  } | null;
}

const ROTULO: Record<PeriodoDoRetrato, string> = {
  hoje: "Hoje",
  "7d": "7 dias",
  "30d": "30 dias",
};

const TETO_DE_ETAPAS = 24;

export function rotuloDoPeriodo(periodo: PeriodoDoRetrato): string {
  return ROTULO[periodo];
}

export function textoDoRetrato(r: RetratoDaOperacao): string {
  const etapas = r.funil.slice(0, TETO_DE_ETAPAS);
  const resto = r.funil.length - etapas.length;
  const linhas = [
    `Período dos cartões: ${ROTULO[r.periodo]}.`,
    `Fila agora: ${r.fila}.`,
    `Conversas abertas agora: ${r.conversasAbertas}.`,
    `Sem próximo passo no período: ${r.semProximaAcao}.`,
    `Atrasadas no período: ${r.atrasadas}.`,
    `Leads novos no período: ${r.leadsNovos}.`,
    `Ganhos no período: ${r.ganhos}.`,
    `Perdidos no período: ${r.perdidos}.`,
    "Funil aberto agora (não muda com o período):",
    ...etapas.map((e) => `- ${e.etapa}: ${e.quantidade}`),
  ];
  if (r.clientesMoope) {
    const c = r.clientesMoope;
    linhas.push(
      `Oportunidades abertas já clientes: ${c.confirmado}.`,
      `Possíveis clientes pelo nome: ${c.possivel}.`,
      `Ambíguas (não escolher): ${c.ambiguo}.`,
      `Ainda só oportunidade: ${c.nao}.`,
    );
    if (c.teto) linhas.push(`A conta de clientes olhou ${c.amostra} oportunidades abertas; há mais.`);
  }
  if (resto > 0) linhas.push(`- e mais ${resto} etapas`);
  return linhas.join("\n");
}

export function instrucaoDaAnalise(retrato: string | null): string {
  const bloco = retrato
    ? `RETRATO JÁ CONSULTADO — estes números são verdade neste turno. Não os reescreva e não os troque por uma estimativa.\n\n${retrato}`
    : "O retrato numérico não carregou neste turno. Não invente fila, funil nem contagem. Diga que o retrato falhou e use as leituras se a pergunta puder ser respondida por elas.";

  return [
    "Você responde ao gestor sobre a operação desta empresa, em português.",
    "Fale como quem já olhou o sistema. Não diga que vai verificar com a equipe.",
    "Não envie mensagem, não mova negócio, não crie tarefa. Se pedirem ação, diga que esta tela só explica e aponte a tela onde a pessoa faz isso.",
    "Se uma leitura falhar ou não existir, diga que não consultou. Não complete com um número que a leitura não devolveu.",
    "Não escreva identificadores internos.",
    bloco,
  ].join("\n\n");
}

export function rotulosDasConsultas(
  nomes: readonly string[],
  rotuloDe: (nome: string) => string | undefined,
): string[] {
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const nome of nomes) {
    const rotulo = rotuloDe(nome) ?? nome;
    if (vistos.has(rotulo)) continue;
    vistos.add(rotulo);
    saida.push(rotulo);
  }
  return saida;
}
