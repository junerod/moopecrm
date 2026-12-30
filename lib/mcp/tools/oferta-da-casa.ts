/**
 * Consulta o catálogo da casa. Só leitura.
 * Com o módulo desligado devolve lista vazia — não inventa preço.
 * O preço de veículo da locadora continua na gestão da frota.
 */
import { z } from "zod";

import { catalogoLigado } from "@/lib/catalogo/modulos";
import { textoDoItem, type Disponibilidade, type KindDoCatalogo, type ModoDePreco } from "@/lib/catalogo/item";
import type { McpToolDefinition } from "../types";

const inputShape = {
  termo: z
    .string()
    .trim()
    .max(80)
    .optional()
    .describe("Parte do nome. Vazio devolve os primeiros itens ativos."),
  limite: z.number().int().min(1).max(8).optional().default(8),
};

export const crmConsultarCatalogo: McpToolDefinition<typeof inputShape> = {
  name: "crm_consultar_catalogo",
  description:
    "Consulta produtos e serviços cadastrados por esta empresa. " +
    "Repita só o nome, a descrição e o valor que voltarem. " +
    "Se o valor for sob consulta, diga isso e ofereça uma pessoa. " +
    "Se estiver sob encomenda ou fora de linha, diga isso. " +
    "Não calcule desconto e não invente número. " +
    "Preço de veículo de locadora não vem daqui.",
  inputSchema: inputShape,
  category: "read",
  requiresRole: "agent",
  requiresScope: "mcp:read",
  handler: async (input, ctx) => {
    const { data: org, error: orgErr } = await ctx.supabase
      .from("organizations")
      .select("settings")
      .eq("id", ctx.organizationId)
      .maybeSingle();
    if (orgErr) throw new Error("consultar_catalogo_falhou");
    if (!catalogoLigado(org?.settings)) {
      return { ligado: false, itens: [] as const };
    }

    let q = ctx.supabase
      .from("catalog_items")
      .select("id, kind, name, description, unit, price_mode, price_cents, currency, availability, image_path")
      .eq("organization_id", ctx.organizationId)
      .eq("active", true)
      .order("name", { ascending: true })
      .limit(input.limite);
    const termo = input.termo?.trim();
    if (termo) q = q.ilike("name", `%${termo}%`);
    const { data, error } = await q;
    if (error) throw new Error("consultar_catalogo_falhou");

    const itens = (data ?? []).map((row) => {
      const kind = row.kind as KindDoCatalogo;
      const price_mode = row.price_mode as ModoDePreco;
      const price_cents = price_mode === "fixo" && typeof row.price_cents === "number" ? row.price_cents : null;
      return {
        item_id: row.id,
        nome: row.name,
        tipo: kind === "produto" ? "produto" : "servico",
        descricao: row.description ?? "",
        unidade: row.unit,
        preco: price_mode === "sob_consulta" ? "sob_consulta" : price_cents,
        moeda: row.currency,
        tem_foto: typeof row.image_path === "string" && row.image_path.length > 0,
        frase: textoDoItem({
          name: String(row.name),
          kind,
          description: typeof row.description === "string" ? row.description : "",
          unit: typeof row.unit === "string" ? row.unit : null,
          price_mode,
          price_cents,
          currency: typeof row.currency === "string" ? row.currency : "BRL",
          availability: (row.availability as Disponibilidade) || "disponivel",
        }),
      };
    });
    return {
      ligado: true,
      itens,
      ...(itens.length === 0 ? { aviso: "Nada com esse nome no catálogo desta empresa." } : {}),
    };
  },
};
