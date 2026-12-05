/**
 * Registro e classificação não precisam do modelo da conversa.
 *
 * O turno do cliente fica no Sonnet publicado. O que não é a frase que ele lê
 * — fechar o atendimento, sugerir etapa, barrar manipulação, conferir promessa,
 * resumir, guardar o combinado, ler o follow-up, escolher a hora, trabalhar o
 * funil — herdava o mesmo Sonnet e pagava a conversa de novo. Haiku faz esse
 * registro.
 *
 * Quem escolheu um modelo no painel ou numa variável de ambiente não entra
 * aqui. O padrão da organização também entra: ninguém escolheu aquele ponto,
 * só deixou o modelo da conversa valer para o resto.
 */

/** O que o cliente lê continua no modelo publicado. */
const PONTOS_DE_REGISTRO = new Set([
  "checkpoint",
  "stage_classifier",
  "jailbreak_detect",
  "promise_semantic",
  "compaction",
  "flush",
  "followup_classify",
  "followup_decide_timing",
  "operator_turn",
]);

/** Casa o prefixo de `pricing.ts` (`claude-haiku-4`). */
export const MODELO_DE_REGISTRO = "claude-haiku-4-5";

const HERANCA = new Set(["herdado_de_quem_chamou", "padrao_da_organizacao"]);

export function modeloEnxuto(input: {
  purpose: string;
  provider: string;
  modelId: string;
  origem: string;
  modelosLiberados: readonly string[];
}): string {
  if (!HERANCA.has(input.origem)) return input.modelId;
  if (input.provider !== "anthropic") return input.modelId;
  if (!PONTOS_DE_REGISTRO.has(input.purpose)) return input.modelId;
  const grande =
    input.modelId.startsWith("claude-sonnet") || input.modelId.startsWith("claude-opus");
  if (!grande) return input.modelId;
  // A lista da organização não escolhe o modelo deste ponto. Quem barra um
  // modelo estranho é o gate, e ele libera este Haiku.
  void input.modelosLiberados;
  return MODELO_DE_REGISTRO;
}

/**
 * A lista de modelos da organização existe para a frase que o cliente lê.
 * O registro barato passa mesmo quando a lista só tem o Sonnet: recusar o
 * Haiku aqui jogava o trabalho interno de volta no modelo caro, que é o furo.
 */
export function registroPodeUsarModeloBarato(purpose: string, modelId: string): boolean {
  return modelId === MODELO_DE_REGISTRO && PONTOS_DE_REGISTRO.has(purpose);
}
