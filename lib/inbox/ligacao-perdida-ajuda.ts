/**
 * Texto da aba Ligações e o rascunho que o atendente coloca no campo.
 *
 * O rascunho não envia. A frase automática, quando um gerente liga o
 * interruptor, sai por outro caminho (`enviar-abertura-ligacao`) e não
 * passa por este arquivo.
 */
import { ABERTURA_LIGACAO, PACING_DEFAULTS } from "@/lib/agent-engine/pacing/defaults";

export const COMPLEMENTO_PADRAO_LIGACAO = "Em que posso ajudar?";

export const TITULO_AJUDA_LIGACAO = "Ligações perdidas";

const MINUTOS = ABERTURA_LIGACAO.intervaloMinimoMs / 60_000;

export const TEXTO_AJUDA_LIGACAO =
  "Esta aba mostra quem ligou e ninguém atendeu. A primeira frase automática só sai se um gerente ligar o interruptor aqui. Sai uma, da lista da loja, e o automático espera a pessoa escrever. Desligado, nada sai por causa da ligação.";

export const PASSOS_AJUDA_LIGACAO = [
  "Só ligação que ninguém atendeu. Chamada atendida no celular já teve gente. Não manda saudação depois.",
  "Uma frase por número, para sempre. O contato guarda que a abertura já saiu. Ligou de novo, não repete. Conversa que já tem texto também não recebe essa frase: ela fica na lista.",
  "A frase sai de uma lista de até cinco, escrita aqui por um gerente. O modelo não inventa essa primeira linha. Cada frase se apresenta como atendimento automático. Se o texto da loja esquecer isso, a linha acrescenta.",
  "Uma mensagem e para. O automático só continua quando a pessoa escrever. Esse envio não passa pelo botão Enviar do atendente, porque esse botão pausa o automático.",
  `No máximo ${ABERTURA_LIGACAO.tetoPorHora} aberturas por hora, uma a cada ${MINUTOS} minutos, entre ${PACING_DEFAULTS.windowStartHour}h e ${PACING_DEFAULTS.windowEndHour}h no relógio de Brasília. Domingo entra, com o mesmo teto. O que passar do teto, do horário, ou de uma conversa que já tem gente, fica nesta lista.`,
  "Fora do horário a frase não sai, e não fica guardada para a manhã. A conversa permanece na lista para um atendente.",
  "Colocar no campo é o caminho de quem ficou na lista. Não envia. O botão Enviar é que envia, e pausa o automático até você devolver. Responder pelo celular tira a pessoa da aba, e o automático segue na próxima mensagem dela.",
  "A lista muda a frase de um número para outro. Isso sozinho não segura o número. O que segura é uma vez por número, o teto, o horário e o silêncio até a pessoa responder. O aviso de digitando não entra neste envio.",
  "Nada nesta tela promete que o WhatsApp nunca vai bloquear o número. O interruptor nasce desligado. Ligar é decisão de um gerente, nesta aba.",
] as const;

/** Hora 0–23 no fuso America/Sao_Paulo. O Brasil não usa horário de verão. */
export function horaEmSaoPaulo(agora: Date): number {
  const h = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    hourCycle: "h23",
  }).format(agora);
  return Number(h);
}

export function saudacaoPeloHorario(hora: number): "Bom dia" | "Boa tarde" | "Boa noite" {
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 18) return "Boa tarde";
  return "Boa noite";
}

/** Rascunho para o atendente. Não é a frase que sai sozinha. */
export function rascunhoDeLigacao(
  agora: Date,
  complemento: string = COMPLEMENTO_PADRAO_LIGACAO,
): string {
  const saudacao = saudacaoPeloHorario(horaEmSaoPaulo(agora));
  const extra = complemento.trim();
  return extra ? `${saudacao}. ${extra}` : `${saudacao}.`;
}
