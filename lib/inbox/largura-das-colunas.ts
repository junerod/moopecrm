/**
 * Largura da lista e da ficha na caixa de entrada.
 *
 * Mora no navegador de quem atende: é preferência de tela, não dado do
 * cliente. O padrão é o que a caixa já usava. Arrastar não passa do mínimo
 * nem do máximo, para a conversa no meio continuar legível.
 */

export type LimitesDeLargura = {
  min: number;
  max: number;
  padrao: number;
};

export const LARGURA_DA_LISTA: LimitesDeLargura = { min: 240, max: 560, padrao: 280 };
export const LARGURA_DA_FICHA: LimitesDeLargura = { min: 240, max: 520, padrao: 280 };

export const CHAVE_LARGURA_LISTA = "inbox-largura-lista";
export const CHAVE_LARGURA_FICHA = "inbox-largura-ficha";

export function limitarLargura(n: number, limites: LimitesDeLargura): number {
  if (!Number.isFinite(n)) return limites.padrao;
  return Math.min(limites.max, Math.max(limites.min, Math.round(n)));
}

export function lerLargura(cru: string | null | undefined, limites: LimitesDeLargura): number {
  if (cru == null || cru.trim() === "") return limites.padrao;
  return limitarLargura(Number(cru), limites);
}
