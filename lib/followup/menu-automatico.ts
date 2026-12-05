/**
 * Menu de primeira mensagem (purpose=bot, gatilho inbound).
 *
 * A empresa que já publicou um assistente não recebe esse menu sozinha:
 * o número novo, ainda sem o assistente, fica quieto em vez de mandar
 * "1. Sou locatário…". Quem atende só com o bot, sem assistente nenhum
 * publicado, continua recebendo o menu.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export function menuDoBotDeveCalar(
  purpose: string | null,
  temAssistentePublicado: boolean,
): boolean {
  return purpose === "bot" && temAssistentePublicado;
}

export const SQL_TEM_ASSISTENTE_PUBLICADO = `
  select exists (
    select 1
      from ai_agents a
      join ai_agent_versions v
        on v.id = a.published_version_id
       and v.organization_id = a.organization_id
     where a.organization_id = $1
       and a.archived_at is null
       and v.status = 'published'
  ) as tem
`;

export async function empresaTemAssistentePublicadoNoCliente(
  admin: SupabaseClient,
  orgId: string,
): Promise<boolean> {
  const { data: agentes, error } = await admin
    .from("ai_agents")
    .select("published_version_id")
    .eq("organization_id", orgId)
    .is("archived_at", null)
    .not("published_version_id", "is", null)
    .limit(20);
  if (error) throw new Error(error.message);
  const ids = (agentes ?? [])
    .map((a) => a.published_version_id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
  if (ids.length === 0) return false;

  const { data: versoes, error: erroVersao } = await admin
    .from("ai_agent_versions")
    .select("id")
    .eq("organization_id", orgId)
    .eq("status", "published")
    .in("id", ids)
    .limit(1);
  if (erroVersao) throw new Error(erroVersao.message);
  return (versoes ?? []).length > 0;
}
