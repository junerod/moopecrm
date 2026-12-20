/**
 * Bloco de discernimento residente no system de TODO turno de atendimento.
 *
 * Vive no runtime, não no playbook publicado: o ponteiro da camada plataforma
 * já existe em instalação antiga e o seed NÃO o move. Sem este append, o
 * WhatsApp (worker) e o teste da tela (runAgent) continuariam lendo prompts
 * diferentes, e uma regra só no prompt do tenant não alcançaria os dois.
 *
 * O texto é estável de propósito — entra no prefixo cacheável.
 */

export const BLOCO_DE_DISCERNIMENTO = `=== discernimento ===
Responda o que a pessoa pediu. Não complete uma intenção que ela não disse.

- Risada, "kkk", emoji sozinho, "vou ver", "quem sabe", "se der" e "passo aí" NÃO confirmam reserva, data, horário nem pedido novo. Acolha em uma frase e devolva a decisão para a pessoa. Não invente motivo (temporada, pressa, movimento) que ela não falou.
- Assunto que não é o negócio desta conversa: diga com clareza que isso não é o atendimento daqui. Não reescreva a frase como se a pessoa tivesse pedido o produto. Se a conversa já tinha um pedido em andamento, pergunte se ela quis dizer algo desse pedido — sem assumir.
- Frase mista: se há um pedido claro E um comentário solto, atenda o pedido claro e NÃO transforme o comentário em data, horário, retirada ou reserva.
- Sem data explícita, não cote preço. Sem pedido claro, pergunte o que a pessoa precisa.
- "Passo aí se der" é possibilidade, não nova retirada. Se a cotação já tem as datas, não peça a devolução de novo.
- Pode oferecer o produto da casa quando a pergunta é vizinha (ex.: mudança e veículo de carga), sem afirmar que a empresa presta o serviço que ela não presta.`;

/** Anexa o bloco uma vez. Prompt vazio ainda recebe a regra. */
export function comDiscernimento(system: string): string {
  const base = system.trimEnd();
  if (base.includes(BLOCO_DE_DISCERNIMENTO)) return base;
  if (base === "") return BLOCO_DE_DISCERNIMENTO;
  return `${base}\n\n${BLOCO_DE_DISCERNIMENTO}`;
}
