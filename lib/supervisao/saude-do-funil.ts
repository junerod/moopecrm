/**
 * Saúde da operação e tempo de funil — contas, não nota solta.
 *
 * Cada eixo só existe quando há denominador. Nota 0–100, maior = mais saudável,
 * e a leitura ao lado é o número que a nota resume. A frase "se piorar" é o
 * que alguém faz amanhã de manhã (doutrina do propósito, §3.5).
 *
 * Eficiência e dano andam juntos: conversão carrega perdas; campanha carrega
 * pedido de saída. Sem isso o desenho premia quem insiste.
 */

export interface EixoDeSaude {
  eixo: string;
  nota: number;
  leitura: string;
  sePiorar: string;
}

export interface EntradaDaSaude {
  primeira_resposta_media_s: number | null;
  fila: number;
  fila_parada: number;
  demandas_abertas: number;
  sem_proxima_acao: number;
  ganhos: number;
  perdidos: number;
  conversao: number | null;
  enviados: number;
  opt_outs: number;
  respostas: number;
  atrasadas: number;
}

const RESPOSTA_BOA_S = 5 * 60;
const RESPOSTA_RUIM_S = 4 * 60 * 60;

function notaEntre(valor: number, bom: number, ruim: number): number {
  if (valor <= bom) return 100;
  if (valor >= ruim) return 0;
  return Math.round(100 * (1 - (valor - bom) / (ruim - bom)));
}

function notaDeFracao(ruim: number, total: number): number {
  if (total <= 0) return 0;
  const taxa = Math.min(1, Math.max(0, ruim / total));
  return Math.round(100 * (1 - taxa));
}

export function mediana(valores: number[]): number | null {
  const xs = valores.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (xs.length === 0) return null;
  const meio = Math.floor(xs.length / 2);
  const valor = xs.length % 2 === 1 ? xs[meio]! : (xs[meio - 1]! + xs[meio]!) / 2;
  return Math.round(valor * 10) / 10;
}

/** Dias de `inicioIso` até `fim`. Negativo ou ilegível não entra na mediana. */
export function diasEntre(inicioIso: string, fim: Date): number | null {
  const inicio = new Date(inicioIso).getTime();
  if (!Number.isFinite(inicio)) return null;
  const dias = (fim.getTime() - inicio) / 86_400_000;
  if (!Number.isFinite(dias) || dias < 0) return null;
  return dias;
}

export function eixosDeSaude(e: EntradaDaSaude): EixoDeSaude[] {
  const eixos: EixoDeSaude[] = [];

  if (e.primeira_resposta_media_s != null && Number.isFinite(e.primeira_resposta_media_s)) {
    const s = e.primeira_resposta_media_s;
    eixos.push({
      eixo: "Resposta",
      nota: notaEntre(s, RESPOSTA_BOA_S, RESPOSTA_RUIM_S),
      leitura:
        s < 60
          ? "1ª resposta média: menos de 1 min"
          : `1ª resposta média: ${Math.round(s / 60)} min`,
      sePiorar:
        "Olhe quem está na fila e quem sumiu do expediente. Resposta lenta aqui é gente, não frase pronta.",
    });
  }

  if (e.fila > 0) {
    eixos.push({
      eixo: "Fila",
      nota: notaDeFracao(e.fila_parada, e.fila),
      leitura: `${e.fila_parada} paradas há mais de 7 dias, de ${e.fila} na fila`,
      sePiorar:
        "Feche ou devolva o que passou de 7 dias antes de medir velocidade. Fila parada esconde quem chegou hoje.",
    });
  }

  if (e.demandas_abertas > 0) {
    eixos.push({
      eixo: "Próximo passo",
      nota: notaDeFracao(e.sem_proxima_acao, e.demandas_abertas),
      leitura: `${e.sem_proxima_acao} sem próximo passo, de ${e.demandas_abertas} demandas abertas`,
      sePiorar:
        "Abra o que está sem data e marque um passo. Sem data, o caso morre em silêncio.",
    });
    eixos.push({
      eixo: "Prazo",
      nota: notaDeFracao(e.atrasadas, e.demandas_abertas),
      leitura: `${e.atrasadas} atrasadas, de ${e.demandas_abertas} demandas abertas. Quem não tem data não entra aqui.`,
      sePiorar: "As atrasadas são o trabalho de amanhã cedo, antes de abrir caso novo.",
    });
  }

  if (e.ganhos + e.perdidos > 0 && e.conversao != null) {
    eixos.push({
      eixo: "Conversão",
      nota: Math.round(Math.min(1, Math.max(0, e.conversao)) * 100),
      leitura: `${e.ganhos} ganhos e ${e.perdidos} perdas no período`,
      sePiorar:
        "Leia o motivo da perda antes de cobrar mais contato. Conversão que sobe junto com pedido de saída é insistência.",
    });
  }

  if (e.enviados > 0) {
    eixos.push({
      eixo: "Campanha",
      nota: notaDeFracao(e.opt_outs, e.enviados),
      leitura: `${e.enviados} envios, ${e.respostas} respostas, ${e.opt_outs} pedidos para parar`,
      sePiorar: "Pare o envio que gera pedido de saída. Volume sem esta conta é dano.",
    });
  }

  return eixos;
}
