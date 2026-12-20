/**
 * O cliente escreveu, a trava barrou o rascunho, e o turno ia acabar em silêncio.
 *
 * Medido em 14/12/2026 numa locação: a resposta das 10:59 foi vetada duas vezes
 * por `promise_semantic` e a das 12:11 por `mass_identical`. Os dois jobs
 * terminaram `done` com zero mensagens. A conversa não estava pausada pelo
 * celular. O cliente ficou no vácuo.
 *
 * A trava NÃO é desligada. O rascunho barrado não sai — ele é que carregava a
 * promessa ou o texto repetido. Sai uma frase curta, escrita aqui. Depois do
 * veto a conversa vai para a equipe, então a frase NÃO pode dizer que a IA
 * continua: isso era o defeito de 20/12/2026 ("Recebi. Deixa eu olhar…").
 * Quem assumiu no celular continua calando: um veto duro na lista
 * (`DENY_HUMAN_ACTIVE` e os irmãos) impede a frase.
 */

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

/** Frases antigas: ainda reconhecidas para não repetir na mesma conversa. */
const FRASES_ANTIGAS = [
  "Recebi. Deixa eu olhar o que você perguntou e já continuo nesta conversa.",
  "Anotado do meu lado. Sigo nos detalhes e te escrevo de novo por aqui.",
  "Vi sua mensagem. Organizo a resposta e mando o próximo passo nesta conversa.",
] as const;

/**
 * A conversa vai para a equipe depois do veto. A frase diz isso, e só isso.
 * `leadId` permanece na assinatura para os chamadores; a redação é uma só.
 */
export const FRASE_QUANDO_A_TRAVA_BARRA =
  "Vou passar sua mensagem para a equipe, que te responde por aqui.";

const FRASES = [FRASE_QUANDO_A_TRAVA_BARRA] as const;

/** Mesmo lead, mesma frase. */
export function fraseQuandoATravaBarra(_leadId: string): string {
  return FRASES[0]!;
}

export function ehFraseQuandoATravaBarra(body: string): boolean {
  const t = body.trim();
  return (FRASES as readonly string[]).includes(t) || (FRASES_ANTIGAS as readonly string[]).includes(t);
}

/** Inclui as redações antigas: se uma delas já saiu, a nova não sai de novo. */
export const FRASES_QUANDO_A_TRAVA_BARRA = [...FRASES, ...FRASES_ANTIGAS] as const;

export function deveMandarFraseQuandoATravaBarra(entrada: {
  enviou: boolean;
  vetos: readonly string[];
}): boolean {
  if (entrada.enviou) return false;
  if (entrada.vetos.length === 0) return false;
  if (entrada.vetos.some((v) => (TRAVAS_DURAS as readonly string[]).includes(v))) return false;
  return entrada.vetos.some((v) => (TRAVAS_DE_CONTEUDO as readonly string[]).includes(v));
}
