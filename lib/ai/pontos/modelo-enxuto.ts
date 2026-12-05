/**
 * Registro e classificação não precisam do modelo da conversa.
 *
 * O turno do cliente fica no Sonnet publicado. O que vem DEPOIS — fechar o
 * atendimento, sugerir etapa, barrar manipulação, conferir promessa, resumir —
 * herdava o mesmo Sonnet e pagava a conversa inteira de novo. Haiku faz esse
 * registro. Quem escolheu um modelo no painel ou numa variável de ambiente
 * não entra aqui: herança não é escolha.
 */

/** O que o cliente lê continua no modelo publicado. */
const PONTOS_DE_REGISTRO = new Set([
  "checkpoint",
  "stage_classifier",
  "jailbreak_detect",
  "promise_semantic",
  "compaction",
]);

/** Casa o prefixo de `pricing.ts` (`claude-haiku-4`). */
export const MODELO_DE_REGISTRO = "claude-haiku-4-5";

export function modeloEnxuto(input: {
  purpose: string;
  provider: string;
  modelId: string;
  origem: string;
  modelosLiberados: readonly string[];
}): string {
  if (input.origem !== "herdado_de_quem_chamou") return input.modelId;
  if (input.provider !== "anthropic") return input.modelId;
  if (!PONTOS_DE_REGISTRO.has(input.purpose)) return input.modelId;
  const grande =
    input.modelId.startsWith("claude-sonnet") || input.modelId.startsWith("claude-opus");
  if (!grande) return input.modelId;
  const lista = input.modelosLiberados;
  if (lista.length > 0 && !lista.includes(MODELO_DE_REGISTRO)) return input.modelId;
  return MODELO_DE_REGISTRO;
}
