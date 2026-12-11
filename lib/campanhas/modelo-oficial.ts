/**
 * O modelo aprovado que a campanha dispara.
 *
 * O wizard guarda o id do espelho. O envio precisa do nome e do idioma,
 * e dos valores dos slots de texto — derivados do contrato, nunca contados à mão.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { deriveTemplateContract } from "@/lib/channels/meta/template-contract";

export interface ModeloOficial {
  name: string;
  language: string;
  components: unknown;
  parameterFormat: string | null;
}

export async function buscarModeloOficial(
  db: SupabaseClient,
  organizationId: string,
  templateId: string | null | undefined,
): Promise<ModeloOficial | null> {
  if (!templateId) return null;
  const { data, error } = await db
    .from("meta_templates")
    .select("name, language, components, parameter_format")
    .eq("id", templateId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as {
    name?: string | null;
    language?: string | null;
    components?: unknown;
    parameter_format?: string | null;
  };
  const name = (row.name ?? "").trim();
  const language = (row.language ?? "").trim();
  if (!name || !language) return null;
  return {
    name,
    language,
    components: row.components ?? [],
    parameterFormat: row.parameter_format ?? null,
  };
}

export function valoresDeTextoParaModelo(input: {
  components: unknown;
  parameterFormat?: string | null;
  nome: string;
  telefone: string;
  email: string;
}): Record<string, string> {
  const components = Array.isArray(input.components) ? input.components : [];
  const contract = deriveTemplateContract({
    name: "campanha",
    language: "pt_BR",
    parameter_format: input.parameterFormat ?? undefined,
    components: components as NonNullable<
      Parameters<typeof deriveTemplateContract>[0]["components"]
    >,
  });
  const texto = contract.slots.filter((s) => s.expects === "text");
  const values: Record<string, string> = {};
  for (const slot of texto) {
    const chave = slot.key.toLowerCase();
    if (/nome|name|cliente/.test(chave)) values[slot.key] = input.nome;
    else if (/mail/.test(chave)) values[slot.key] = input.email;
    else if (/tel|fone|phone|whats/.test(chave)) values[slot.key] = input.telefone;
    else if (texto.length === 1) values[slot.key] = input.nome;
  }
  return values;
}
