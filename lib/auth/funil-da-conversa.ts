/**
 * Recorte de funil na conversa. Service role bypassa RLS, então o handler
 * pergunta de novo com a organização da sessão e o ator humano.
 */
import { contatoCabeNoFunil } from "@/lib/auth/acesso";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { createAdminClient } from "@/lib/supabase/admin";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { ApiError } from "@/lib/api/types";

export async function conversasVisiveisPeloFunil<T extends { contact_id: string | null }>(
  organizationId: string,
  actor: HandlerCtx["actor"],
  conversas: T[],
): Promise<T[]> {
  if (actor.type !== "user" || conversas.length === 0) return conversas;
  const admin = createAdminClient();
  const retrato = await lerAcesso(admin, organizationId, actor.id);
  if (!retrato.personalizado || retrato.responsavel || retrato.funilEscopo !== "escolhidos") {
    if (!retrato.personalizado || retrato.responsavel) return conversas;
    if ((retrato.niveis.funis ?? "nenhum") !== "nenhum") return conversas;
  }
  const contactIds = [...new Set(conversas.map((c) => c.contact_id).filter((id): id is string => Boolean(id)))];
  const pipelinesPorContato = await pipelinesDosContatos(admin, organizationId, contactIds);
  return conversas.filter((conversa) =>
    contatoCabeNoFunil(retrato, conversa.contact_id ? (pipelinesPorContato.get(conversa.contact_id) ?? []) : []),
  );
}

export async function exigeConversaNoFunil(
  organizationId: string,
  actor: HandlerCtx["actor"],
  contactId: string | null,
  requestId: string,
): Promise<void> {
  const visiveis = await conversasVisiveisPeloFunil(organizationId, actor, [{ contact_id: contactId }]);
  if (visiveis.length === 0) {
    throw new ApiError(404, "not_found", undefined, requestId, "Conversa não encontrada.");
  }
}

async function pipelinesDosContatos(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string,
  contactIds: string[],
): Promise<Map<string, string[]>> {
  const mapa = new Map<string, string[]>();
  if (contactIds.length === 0) return mapa;
  const { data, error } = await admin
    .from("crm_leads")
    .select("contact_id, pipeline_id")
    .eq("organization_id", organizationId)
    .in("contact_id", contactIds);
  if (error) return mapa;
  for (const row of data ?? []) {
    if (!row.contact_id || !row.pipeline_id) continue;
    const atual = mapa.get(row.contact_id) ?? [];
    atual.push(row.pipeline_id);
    mapa.set(row.contact_id, atual);
  }
  return mapa;
}
