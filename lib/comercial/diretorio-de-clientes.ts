/**
 * Diretório de identidade dos tenants. Só campos para casar lead com cliente.
 * Sem conversa, mensagem ou ficha de outro tenant.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { TenantClienteMoope } from "./lead-virou-cliente";

const TETO_ORGS = 2_000;
const TETO_MEMBROS = 8_000;
const TETO_CANAIS = 4_000;

type Membro = { user_id: string; organization_id: string };
type Canal = { organization_id: string; phone_number: string | null };

async function emailsDosUsuarios(
  admin: SupabaseClient,
  userIds: string[],
): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  const unique = [...new Set(userIds)];
  const lote = 20;
  for (let i = 0; i < unique.length; i += lote) {
    const fatia = unique.slice(i, i + lote);
    await Promise.all(
      fatia.map(async (id) => {
        try {
          const { data } = await admin.auth.admin.getUserById(id);
          const email = data?.user?.email?.trim().toLowerCase();
          if (email) mapa.set(id, email);
        } catch {
          // E-mail ausente não derruba o cruzamento dos outros tenants.
        }
      }),
    );
  }
  return mapa;
}

export async function carregarDiretorioDeClientesMoope(
  admin: SupabaseClient,
  orgComercialId: string,
): Promise<TenantClienteMoope[]> {
  const { data: orgs, error: orgErr } = await admin
    .from("organizations")
    .select("id, display_name, legal_name, cnpj, status, settings")
    .neq("id", orgComercialId)
    .neq("status", "redacted")
    .limit(TETO_ORGS);
  if (orgErr) throw new Error(orgErr.message);

  const lista = (orgs ?? []) as Array<{
    id: string;
    display_name: string;
    legal_name: string | null;
    cnpj: string | null;
    status: string;
    settings: Record<string, unknown> | null;
  }>;
  if (lista.length === 0) return [];

  const ids = lista.map((o) => o.id);

  const [{ data: membros }, { data: canais }, { data: conexoes }] = await Promise.all([
    admin
      .from("user_organizations")
      .select("user_id, organization_id")
      .in("organization_id", ids)
      .is("revoked_at", null)
      .limit(TETO_MEMBROS),
    admin
      .from("channel_sessions")
      .select("organization_id, phone_number")
      .in("organization_id", ids)
      .is("archived_at", null)
      .limit(TETO_CANAIS),
    admin
      .from("moope_connections")
      .select("organization_id, partner_tenant_id")
      .in("organization_id", ids),
  ]);

  const emails = await emailsDosUsuarios(
    admin,
    ((membros ?? []) as Membro[]).map((m) => m.user_id),
  );

  const emailsPorOrg = new Map<string, string[]>();
  for (const m of (membros ?? []) as Membro[]) {
    const email = emails.get(m.user_id);
    if (!email) continue;
    const atual = emailsPorOrg.get(m.organization_id) ?? [];
    if (!atual.includes(email)) atual.push(email);
    emailsPorOrg.set(m.organization_id, atual);
  }

  const fonesPorOrg = new Map<string, string[]>();
  for (const c of (canais ?? []) as Canal[]) {
    const fone = c.phone_number?.trim();
    if (!fone) continue;
    const atual = fonesPorOrg.get(c.organization_id) ?? [];
    if (!atual.includes(fone)) atual.push(fone);
    fonesPorOrg.set(c.organization_id, atual);
  }

  const partnerPorOrg = new Map<string, string>();
  for (const row of (conexoes ?? []) as Array<{ organization_id: string; partner_tenant_id: string | null }>) {
    if (row.partner_tenant_id) partnerPorOrg.set(row.organization_id, row.partner_tenant_id);
  }

  return lista.map((o) => {
    const settings = o.settings ?? {};
    const moope = settings.moope && typeof settings.moope === "object"
      ? (settings.moope as Record<string, unknown>)
      : null;
    const partnerSettings =
      typeof moope?.partner_tenant_id === "string" ? moope.partner_tenant_id : null;
    return {
      id: o.id,
      display_name: o.display_name,
      legal_name: o.legal_name,
      cnpj: o.cnpj,
      status: o.status,
      emails: emailsPorOrg.get(o.id) ?? [],
      telefones: fonesPorOrg.get(o.id) ?? [],
      partner_tenant_id: partnerPorOrg.get(o.id) ?? partnerSettings,
    };
  });
}
