import { cabeMaisAssento, responsavelUserId, subusuariosUsados } from "@/lib/auth/assentos";
import type { Concessao } from "@/lib/auth/concessoes";
import { ehConcessao } from "@/lib/auth/concessoes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface RetratoDeAssentos {
  limite: number;
  usados: number;
  membrosAtivos: number;
  convitesPendentes: number;
  responsavelUserId: string | null;
}

type Admin = ReturnType<typeof createAdminClient>;

export async function retratoDeAssentos(admin: Admin, orgId: string): Promise<RetratoDeAssentos | null> {
  const agora = new Date().toISOString();
  const [org, membros, pendentes] = await Promise.all([
    admin.from("organizations").select("seat_limit, responsavel_user_id").eq("id", orgId).maybeSingle(),
    admin
      .from("user_organizations")
      .select("user_id, accepted_at, created_at")
      .eq("organization_id", orgId)
      .is("revoked_at", null),
    admin
      .from("team_invites")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", agora),
  ]);
  if (org.error || membros.error || pendentes.error) return null;
  const limite = org.data?.seat_limit ?? 5;
  const linhas = membros.data ?? [];
  const membrosAtivos = linhas.length;
  const convitesPendentes = pendentes.count ?? 0;
  return {
    limite,
    membrosAtivos,
    convitesPendentes,
    responsavelUserId: responsavelUserId(linhas, org.data?.responsavel_user_id ?? null),
    usados: subusuariosUsados(membrosAtivos, convitesPendentes),
  };
}

export function aindaCabe(retrato: RetratoDeAssentos, novos: number): boolean {
  return cabeMaisAssento({
    limite: retrato.limite,
    membrosAtivos: retrato.membrosAtivos,
    convitesPendentes: retrato.convitesPendentes,
    novos,
  });
}

/** Lê com o JWT de quem está logado. RLS devolve só as concessões dele, ou todas se for admin. */
export async function lerConcessoes(orgId: string, userId: string): Promise<Concessao[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("member_grants")
    .select("capability")
    .eq("organization_id", orgId)
    .eq("user_id", userId);
  if (error || !data) return [];
  return data.map((row) => row.capability).filter(ehConcessao);
}

/**
 * Coluna nova. Se a instalação ainda não aplicou a migration, segue ligado:
 * desligar assistente no meio de um update pela metade apagaria o que já funciona.
 */
export async function assistentesLigados(orgId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("assistentes_habilitados")
    .eq("id", orgId)
    .maybeSingle();
  if (error || !data) return true;
  return data.assistentes_habilitados !== false;
}
