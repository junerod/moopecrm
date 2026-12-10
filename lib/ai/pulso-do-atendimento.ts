/**
 * O que a tela de execuções não conseguia dizer.
 *
 * Ela conta execução que RODOu. Quando o WhatsApp não avisa o CRM, o
 * assistente nem é chamado: a fila enche, a tabela de execuções continua
 * verde, e quem atende conclui que "travou" sem nenhum erro. Medido na
 * Absoluta em 9 dez 2026: último turno 14:51, contêiner do WhatsApp recriado
 * às 15:13 sem o nome que aponta para o CRM, milhares de webhooks com
 * ENOTFOUND, e a tela dizendo "nenhuma falha".
 *
 * Esta função não lê banco. Quem chama entrega os fatos já filtrados pela
 * organização. O texto é o que a pessoa lê — sem nome de contêiner.
 */

/** Mensagem nova ainda no debounce não é pane. Dez minutos é o piso. */
export const ESPERA_MINIMA_MS = 10 * 60 * 1000;

/** Turno recente, sem fila, é "está atendendo" e não "ninguém escreveu". */
export const TURNO_RECENTE_MS = 30 * 60 * 1000;

export type EstadoDoPulso = "atendendo" | "em_espera" | "mudo" | "canal_fora";

export interface FatosDoPulso {
  /** Existe sessão não arquivada. */
  temCanal: boolean;
  /** Alguma dessas está WORKING. É o único estado em que mensagem entra. */
  temCanalNoAr: boolean;
  /** ISO da última inbound que NÃO veio de importação de histórico. */
  ultimaAoVivo: string | null;
  /** ISO do último job inbound_turn. */
  ultimoTurno: string | null;
  /** Inbound gravada depois do último turno (ou todas, se nunca houve turno). */
  semTurno: number;
  /** Dessas, quantas vieram marcadas como histórico do aparelho. */
  historicoSemTurno: number;
  /**
   * Idade da inbound mais antiga que ainda não teve turno.
   * Zero quando não há nenhuma.
   */
  esperaMs: number;
}

export interface PulsoDoAtendimento {
  estado: EstadoDoPulso;
  titulo: string;
  detalhe: string;
  oQueFazer: string | null;
}

export function lerPulsoDoAtendimento(fatos: FatosDoPulso, agoraMs: number): PulsoDoAtendimento {
  if (!fatos.temCanalNoAr) {
    return {
      estado: "canal_fora",
      titulo: fatos.temCanal ? "O WhatsApp não está no ar." : "Não há um WhatsApp ligado.",
      detalhe:
        "Enquanto a conexão estiver assim, o assistente não recebe mensagem. Esta tela não mostra falha, porque ele nem chega a ser chamado.",
      oQueFazer: "Abra Conexões e reconecte. Se pedir o QR, escaneie de novo.",
    };
  }

  if (fatos.semTurno > 0 && fatos.esperaMs >= ESPERA_MINIMA_MS) {
    const n = fatos.semTurno;
    const peloHistorico = fatos.historicoSemTurno > 0;
    return {
      estado: "mudo",
      titulo: peloHistorico
        ? "As mensagens entraram na fila, mas o assistente não foi chamado."
        : "Chegaram mensagens e o assistente ainda não rodou.",
      detalhe: peloHistorico
        ? `${n} ${n === 1 ? "mensagem chegou" : "mensagens chegaram"} pelo histórico do aparelho, sem um aviso ao vivo. Não há execução para mostrar como falha.`
        : `${n} ${n === 1 ? "mensagem está" : "mensagens estão"} na fila há mais de 10 minutos sem um turno.`,
      oQueFazer:
        "Quem cuida do servidor precisa conferir se o WhatsApp consegue avisar o CRM. Reconectar o número não cria o turno das mensagens que já entraram.",
    };
  }

  const turnoMs = fatos.ultimoTurno ? Date.parse(fatos.ultimoTurno) : NaN;
  if (Number.isFinite(turnoMs) && agoraMs - turnoMs < TURNO_RECENTE_MS && fatos.semTurno === 0) {
    return {
      estado: "atendendo",
      titulo: "O assistente está recebendo as mensagens.",
      detalhe: "O último turno rodou faz pouco. Mensagem nova ao vivo chama outro.",
      oQueFazer: null,
    };
  }

  return {
    estado: "em_espera",
    titulo: "Não chegou mensagem nova para o assistente.",
    detalhe: fatos.ultimoTurno
      ? "Não é uma falha. Desde o último turno ninguém escreveu por um caminho que chame a inteligência."
      : "Ainda não houve um turno. A primeira mensagem ao vivo passa a aparecer aqui.",
    oQueFazer: null,
  };
}
