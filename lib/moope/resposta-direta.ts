/**
 * A IA do assistente continua ligada nos dois lados deste interruptor.
 * Ligado, o modo misto fica explícito: a gestão manda a frase quando o fato
 * fechou; o que não fechou a IA escreve, já com o resultado da consulta.
 * Facejus (juridico) e conexão ausente nunca passam por aqui.
 */
export const ROTULO_MODO_MISTO = "Modo misto: a gestão responde o que fechou";

export const TEXTO_MODO_MISTO =
  "A IA continua ligada. Ligado, preço, lugares, data de volta, boleto, PIX, contrato, documentos e valor em aberto saem na frase da gestão quando a API fechou o fato. O que não fechou a IA escreve, com esse resultado na mão, sem consultar de novo. Carro é à parte: se está na frota, se está alugado ou se fica livre num período, a frase sai da gestão mesmo com o interruptor desmarcado. A IA não reescreve esse fato e não confirma um modelo que a lista não devolveu. O bloco do bot não usa este interruptor. Facejus e quem atende na mão não têm este caminho.";

export function respostaDiretaDaConexao(
  conn: { kind: string; status: string; resposta_direta?: boolean | null } | null,
): boolean {
  return conn?.kind === "locadora" && conn.status === "active" && conn.resposta_direta === true;
}
