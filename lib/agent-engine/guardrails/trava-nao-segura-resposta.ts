/**
 * Travas de conteúdo medem o rascunho. Não escolhem o texto que o cliente lê.
 *
 * Medido em 20/12/2026 na Absoluta: a trava barrou respostas corretas e o
 * cliente recebeu "Anotado do meu lado. Sigo nos detalhes…". Frase pronta
 * no lugar da resposta é pior do que o rascunho. A primeira passagem ensina
 * o modelo a reescrever. A segunda manda o rascunho com estas travas
 * desarmadas. Se o modelo não reenviar, o fim do turno manda o mesmo
 * rascunho. Opt-out, humano no comando, LGPD, janela fechada e preço fora
 * da tabela continuam calando.
 */
export const TRAVAS_QUE_NAO_SEGURAM_A_RESPOSTA = ["promise_semantic", "mass_identical"] as const;

export function travaNaoSeguraAResposta(code: string): boolean {
  return (TRAVAS_QUE_NAO_SEGURAM_A_RESPOSTA as readonly string[]).includes(code);
}
