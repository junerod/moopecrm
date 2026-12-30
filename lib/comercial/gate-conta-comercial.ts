/**
 * Cruzar tenants só vale para a conta comercial da MOOPE, e só se ela for
 * super-admin da instalação, na organização do fluxo comercial.
 *
 * Outra pessoa, outro tenant ou token de agente: o MCP segue como hoje.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { EMAIL_FLUXO_COMERCIAL, rotuloDaLinha } from "@/lib/assessor/config";
import type { McpContext } from "@/lib/mcp/types";

export function emailEhContaComercial(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase() === EMAIL_FLUXO_COMERCIAL;
}

export async function orgEhFluxoComercialMoope(
  admin: SupabaseClient,
  organizationId: string,
): Promise<boolean> {
  const { data } = await admin
    .from("channel_sessions")
    .select("phone_number")
    .eq("organization_id", organizationId)
    .is("archived_at", null);
  return (data ?? []).some((s) => rotuloDaLinha((s as { phone_number?: string | null }).phone_number) !== null);
}

async function emailDoUsuario(admin: SupabaseClient, userId: string): Promise<string | null> {
  try {
    const { data } = await admin.auth.admin.getUserById(userId);
    return data?.user?.email ?? null;
  } catch {
    return null;
  }
}

async function ehPlatformAdminAtivo(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await admin
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .maybeSingle();
  return Boolean(data?.user_id);
}

export function userIdDoAtorMcp(ctx: McpContext): string | null {
  if (ctx.sessionUserId) return ctx.sessionUserId;
  if (ctx.createdByUserId) return ctx.createdByUserId;
  return null;
}

export async function podeCruzarClientesMoope(ctx: McpContext): Promise<boolean> {
  const userId = userIdDoAtorMcp(ctx);
  if (!userId) return false;

  const email = ctx.actorEmail ?? (await emailDoUsuario(ctx.supabase, userId));
  if (!emailEhContaComercial(email)) return false;
  if (!(await ehPlatformAdminAtivo(ctx.supabase, userId))) return false;
  return orgEhFluxoComercialMoope(ctx.supabase, ctx.organizationId);
}
