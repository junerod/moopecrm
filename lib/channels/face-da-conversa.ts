/**
 * A cara da conversa na caixa — três origens, nunca uma só palavra.
 *
 * WhatsApp é todo transporte de número. Direct é a mensagem privada.
 * Instagram é o comentário no post, que entra na mesma caixa com outra cara:
 * senão a pessoa não sabe se escreveu no Direct ou embaixo do post.
 *
 * Conversa antiga, sem `metadata.entrada`, continua Direct. Não reescreve
 * histórico para a caixa passar a mentir "Instagram" no que já era DM.
 */
import { especieDoProvider } from "./especie";

export const FACES_DA_CONVERSA = ["whatsapp", "direct", "instagram"] as const;
export type FaceDaConversa = (typeof FACES_DA_CONVERSA)[number];

const ROTULO: Record<FaceDaConversa, string> = {
  whatsapp: "WhatsApp",
  direct: "Direct",
  instagram: "Instagram",
};

export function rotuloDaFace(face: FaceDaConversa): string {
  return ROTULO[face];
}

export function faceDaConversa(input: {
  provider: string | null | undefined;
  metadata?: Record<string, unknown> | null;
}): FaceDaConversa | null {
  const especie = especieDoProvider(input.provider);
  if (!especie) return null;
  if (especie === "whatsapp") return "whatsapp";
  const entrada = input.metadata?.entrada;
  if (entrada === "comentario") return "instagram";
  return "direct";
}
