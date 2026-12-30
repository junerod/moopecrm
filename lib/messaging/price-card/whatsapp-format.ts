/**
 * Formatador estruturado de cartão / tabela de preços para WhatsApp.
 *
 * O WhatsApp NÃO renderiza tabelas Markdown (`| col | col |`) — no celular elas
 * quebram e ficam ilegíveis. Este módulo formata usando exclusivamente a
 * tipografia nativa do WhatsApp (`*negrito*`, `_itálico_`, bullets e divisores),
 * mantendo 100% dos valores copiáveis e verificáveis pelo `quoteMatchGate`.
 */
import { z } from "zod";

export const priceTableRowSchema = z.object({
  item: z.string().trim().min(1).max(120),
  detail: z.string().trim().max(160).optional(),
  price: z.string().trim().min(1).max(60),
  highlight: z.string().trim().max(40).optional(),
});

export const priceTableTotalSchema = z.object({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(60),
  bold: z.boolean().optional(),
});

export const priceCardSchema = z.object({
  title: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().max(140).optional(),
  rows: z.array(priceTableRowSchema).min(1).max(14),
  totals: z.array(priceTableTotalSchema).max(6).optional(),
  footer: z.string().trim().max(220).optional(),
});

export type PriceTableRow = z.infer<typeof priceTableRowSchema>;
export type PriceTableTotal = z.infer<typeof priceTableTotalSchema>;
export type PriceCardInput = z.infer<typeof priceCardSchema>;

/** Formata o cartão/tabela para exibição limpa em texto no WhatsApp. */
export function formatarTabelaWhatsapp(input: PriceCardInput): string {
  const linhas: string[] = [];

  linhas.push(`*${input.title}*`);
  if (input.subtitle?.trim()) {
    linhas.push(`_${input.subtitle.trim()}_`);
  }
  linhas.push("");

  for (const row of input.rows) {
    const tag = row.highlight?.trim() ? ` _(${row.highlight.trim()})_` : "";
    linhas.push(`• *${row.item}* — ${row.price}${tag}`);
    if (row.detail?.trim()) {
      linhas.push(`   _${row.detail.trim()}_`);
    }
  }

  if (input.totals && input.totals.length > 0) {
    linhas.push("");
    for (const total of input.totals) {
      if (total.bold) {
        linhas.push(`*${total.label}:* *${total.value}*`);
      } else {
        linhas.push(`*${total.label}:* ${total.value}`);
      }
    }
  }

  if (input.footer?.trim()) {
    linhas.push("");
    linhas.push(`_${input.footer.trim()}_`);
  }

  return linhas.join("\n");
}
