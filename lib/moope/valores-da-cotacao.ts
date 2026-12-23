/**
 * Os R$ que a cotação fechada autoriza. A trava de envio compara a mensagem
 * com esta lista. Sem cotação, a lista não nasce e a trava não inventa valor.
 */
import type { CotacaoFechada, PlanoDaCotacao } from "@/lib/moope/cliente-locadora";

function acrescentar(lista: number[], valor: number | null | undefined): void {
  if (valor == null || !Number.isFinite(valor)) return;
  lista.push(Math.round(valor * 100) / 100);
}

function doPlano(lista: number[], plano: PlanoDaCotacao): void {
  acrescentar(lista, plano.total);
  acrescentar(lista, plano.valor_pix);
  acrescentar(lista, plano.valor_com_desconto);
  for (const dia of plano.dias) acrescentar(lista, dia.valor_diario);
}

export function valoresDaCotacao(cotacao: CotacaoFechada): number[] {
  const lista: number[] = [];
  acrescentar(lista, cotacao.total);
  acrescentar(lista, cotacao.valor_pix);
  acrescentar(lista, cotacao.valor_com_desconto);
  for (const dia of cotacao.dias) acrescentar(lista, dia.valor_diario);
  for (const plano of cotacao.planos) doPlano(lista, plano);
  return [...new Set(lista)];
}

export function reaisDaMensagem(texto: string): number[] {
  const achados: number[] = [];
  const re = /R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2}|\d+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    const bruto = m[1] ?? "";
    const n = bruto.includes(",")
      ? Number(bruto.replace(/\./g, "").replace(",", "."))
      : Number(bruto);
    if (Number.isFinite(n)) achados.push(Math.round(n * 100) / 100);
  }
  return achados;
}

export function mensagemBateComACotacao(texto: string, permitidos: readonly number[]): boolean {
  if (permitidos.length === 0) return true;
  const daMensagem = reaisDaMensagem(texto);
  if (daMensagem.length === 0) return true;
  const ok = new Set(permitidos.map((n) => Math.round(n * 100) / 100));
  return daMensagem.every((n) => ok.has(n));
}
