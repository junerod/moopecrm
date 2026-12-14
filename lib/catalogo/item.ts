/**
 * Produto ou serviço que a empresa oferece aos clientes dela.
 * Preço fixo exige centavos. Sob consulta não guarda número — vazio não vira zero.
 */
import { z } from "zod";

export const KINDS_DO_CATALOGO = ["produto", "servico"] as const;
export type KindDoCatalogo = (typeof KINDS_DO_CATALOGO)[number];

export const MODOS_DE_PRECO = ["fixo", "sob_consulta"] as const;
export type ModoDePreco = (typeof MODOS_DE_PRECO)[number];

/** Não é quantidade em estoque. Visível, sob encomenda ou fora de linha. */
export const DISPONIBILIDADES = ["disponivel", "sob_encomenda", "indisponivel"] as const;
export type Disponibilidade = (typeof DISPONIBILIDADES)[number];

export const ROTULO_DA_DISPONIBILIDADE: Record<Disponibilidade, string> = {
  disponivel: "Disponível",
  sob_encomenda: "Sob encomenda",
  indisponivel: "Fora de linha",
};

export const ROTULO_DO_KIND: Record<KindDoCatalogo, string> = {
  produto: "Produto",
  servico: "Serviço",
};

const nome = z.string().trim().min(1).max(160);
const descricao = z.string().max(4000).optional().default("");
const unidade = z
  .string()
  .trim()
  .max(40)
  .optional()
  .transform((s) => (s ? s : null));

export const itemDeCatalogoSchema = z
  .object({
    kind: z.enum(KINDS_DO_CATALOGO),
    name: nome,
    description: descricao,
    unit: unidade,
    price_mode: z.enum(MODOS_DE_PRECO),
    price_cents: z.number().int().min(0).max(100_000_000).nullable().optional(),
    currency: z
      .string()
      .trim()
      .length(3)
      .optional()
      .transform((s) => (s ? s.toUpperCase() : "BRL")),
    active: z.boolean().optional().default(true),
    availability: z.enum(DISPONIBILIDADES).optional().default("disponivel"),
  })
  .superRefine((item, ctx) => {
    if (item.price_mode === "sob_consulta") {
      if (item.price_cents != null) {
        ctx.addIssue({
          code: "custom",
          message: "Sob consulta não leva valor.",
          path: ["price_cents"],
        });
      }
      return;
    }
    if (item.price_cents == null) {
      ctx.addIssue({
        code: "custom",
        message: "Informe o valor ou marque sob consulta.",
        path: ["price_cents"],
      });
    }
  });

export type ItemDeCatalogoInput = z.infer<typeof itemDeCatalogoSchema>;

export interface ItemDeCatalogo {
  id: string;
  kind: KindDoCatalogo;
  name: string;
  description: string;
  unit: string | null;
  price_mode: ModoDePreco;
  price_cents: number | null;
  currency: string;
  image_path: string | null;
  active: boolean;
  availability: Disponibilidade;
}

export interface LinhaCongelada {
  catalog_item_id: string;
  quantity: number;
}

export const linhasDaPropostaSchema = z
  .array(
    z.object({
      catalog_item_id: z.string().uuid(),
      quantity: z.number().positive().max(9999),
    }),
  )
  .max(30);

/** "180,00" ou "1.800,50" → centavos. Texto vazio devolve null. Não arredonda para cima. */
export function centavosDeTexto(valor: string): number | null {
  const limpo = valor.trim();
  if (!limpo) return null;
  const semMilhar = limpo.replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(semMilhar)) return null;
  const [inteiro, frac = ""] = semMilhar.split(".");
  const cents = Number(inteiro) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

export function textoDeCentavos(cents: number): string {
  const abs = Math.abs(Math.trunc(cents));
  const inteiro = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const mil = String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${mil},${frac}`;
}

/**
 * Texto que sai no WhatsApp e o que a IA pode repetir.
 * Sob consulta não ganha número. Foto não entra nesta frase.
 */
export function textoDoItem(item: {
  name: string;
  kind: KindDoCatalogo;
  description?: string | null;
  unit?: string | null;
  price_mode: ModoDePreco;
  price_cents?: number | null;
  currency?: string | null;
  availability?: Disponibilidade | null;
}): string {
  const partes = [`${item.name.trim()} — ${ROTULO_DO_KIND[item.kind].toLowerCase()}`];
  if (item.price_mode === "sob_consulta" || item.price_cents == null) {
    partes.push("Valor sob consulta.");
  } else {
    const moeda = item.currency === "BRL" || !item.currency ? "R$" : item.currency;
    const unidade = item.unit?.trim() ? ` por ${item.unit.trim()}` : "";
    partes.push(`${moeda} ${textoDeCentavos(item.price_cents)}${unidade}.`);
  }
  if (item.availability === "sob_encomenda") partes.push("Sob encomenda.");
  if (item.availability === "indisponivel") partes.push("Fora de linha.");
  const desc = item.description?.trim();
  if (desc) partes.push(desc);
  return partes.join("\n");
}
