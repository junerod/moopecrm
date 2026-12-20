/**
 * O cliente escreveu, a trava barrou o rascunho, e o turno ia acabar em silêncio.
 *
 * Medido em 14/12/2026 numa locação: a resposta das 10:59 foi vetada duas vezes
 * por `promise_semantic` e a das 12:11 por `mass_identical`. Os dois jobs
 * terminaram `done` com zero mensagens. A conversa não estava pausada pelo
 * celular. O cliente ficou no vácuo.
 *
 * A trava NÃO é desligada. O rascunho barrado não sai — ele é que carregava a
 * promessa ou o texto repetido. Sai uma frase curta, escrita aqui, sem preço,
 * sem garantia e sem prometer uma pessoa. Quem assumiu no celular continua
 * calando: um veto duro na lista (`DENY_HUMAN_ACTIVE` e os irmãos) impede a frase.
 */
import { createHash } from "node:crypto";

/** Travas de conteúdo: protegem a frase, mas não podem ser o fim do atendimento. */
export const TRAVAS_DE_CONTEUDO = ["promise_semantic", "mass_identical", "promise_out_of_table"] as const;

/**
 * Vetos que continuam em silêncio. Soltar uma frase aqui falaria por cima de
 * quem assumiu, escreveria para quem pediu para parar, ou furaria a janela.
 */
export const TRAVAS_DURAS = [
  "contato_bloqueado",
  "lgpd_anonymized",
  "lgpd_missing_legal_basis",
  "DENY_BLOCKED",
  "DENY_CLOSED",
  "DENY_HUMAN_ACTIVE",
  "DENY_PAUSED",
  "messaging_window_closed",
] as const;

/**
 * Três redações de verdade, não sinônimo. O spinning, se um dia voltar a
 * olhar esta frase, conta Jaccard de palavras: trocar um adjetivo não basta.
 * O lead entra só como semente — o nome dele não vai no texto.
 */
const FRASES = [
  "Recebi. Deixa eu olhar o que você perguntou e já continuo nesta conversa.",
  "Anotado do meu lado. Sigo nos detalhes e te escrevo de novo por aqui.",
  "Vi sua mensagem. Organizo a resposta e mando o próximo passo nesta conversa.",
] as const;

function variante(leadId: string): (typeof FRASES)[number] {
  const digest = createHash("sha256").update(leadId).digest();
  return FRASES[digest.readUInt32BE(0) % FRASES.length]!;
}

/** Mesmo lead, mesma frase. Lead diferente, outra redação. */
export function fraseQuandoATravaBarra(leadId: string): string {
  return variante(leadId);
}

export function ehFraseQuandoATravaBarra(body: string): boolean {
  return (FRASES as readonly string[]).includes(body.trim());
}

export const FRASES_QUANDO_A_TRAVA_BARRA = FRASES;

export function deveMandarFraseQuandoATravaBarra(entrada: {
  enviou: boolean;
  vetos: readonly string[];
}): boolean {
  if (entrada.enviou) return false;
  if (entrada.vetos.length === 0) return false;
  if (entrada.vetos.some((v) => (TRAVAS_DURAS as readonly string[]).includes(v))) return false;
  return entrada.vetos.some((v) => (TRAVAS_DE_CONTEUDO as readonly string[]).includes(v));
}
