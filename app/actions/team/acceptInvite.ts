"use server";
/**
 * Server Action: accept a team invite token.
 *
 * Steps:
 *   1. Verify HMAC token (signature + expiry).
 *   2. Get current authenticated user from cookie session.
 *   3. Email mismatch → return error (UI tells user to sign out / use the right account).
 *   4. INSERT user_organizations (organization_id, user_id, role, accepted_at, invited_by=null).
 *      If a revoked row already exists for (user, org), reactivate it instead.
 *   5. Audit `member.accepted` and redirect to /app/inbox.
 */
import { redirect } from "next/navigation";

import { audit } from "@/lib/audit";
import { verifyInviteToken } from "@/lib/auth/invite-token";
import { aindaCabe, retratoDeAssentos } from "@/lib/auth/ler-concessoes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type AcceptInviteResult =
  | { ok: true }
  | { ok: false; error: "invalid_or_expired" | "email_mismatch" | "not_authenticated" | "seat_limit_reached" | "internal_error"; message?: string; expectedEmail?: string };

export async function acceptInviteAction(token: string): Promise<AcceptInviteResult> {
  const payload = verifyInviteToken(token);
  if (!payload) return { ok: false, error: "invalid_or_expired" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const userEmail = (user.email ?? "").trim().toLowerCase();
  const inviteEmail = payload.email.trim().toLowerCase();
  if (userEmail !== inviteEmail) {
    return { ok: false, error: "email_mismatch", expectedEmail: payload.email };
  }

  // Reactivate or insert. RLS em user_organizations exige admin da org para
  // INSERT/UPDATE (user_orgs_insert/update) — o convidado ainda NÃO é membro, então
  // não pode se auto-inserir. A escrita da membership usa o service role. Autorização:
  // token HMAC verificado + email do usuário autenticado === email do convite; org e
  // role vêm do token assinado (fonte confiável), nunca do body.
  const db = createAdminClient();
  const { data: existing, error: fetchErr } = await db
    .from("user_organizations")
    .select("id, revoked_at")
    .eq("user_id", user.id)
    .eq("organization_id", payload.organization_id)
    .maybeSingle();
  if (fetchErr) {
    return { ok: false, error: "internal_error", message: fetchErr.message };
  }

  const jaAtivo = Boolean(existing?.id && !existing.revoked_at);
  const agora = new Date().toISOString();
  const { data: pendente, error: pendenteErr } = await db
    .from("team_invites")
    .select("id, preset, full_name, phone, job_title, address, funil_escopo, funis")
    .eq("organization_id", payload.organization_id)
    .eq("email", inviteEmail)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", agora)
    .limit(1);
  if (pendenteErr) {
    return { ok: false, error: "internal_error", message: pendenteErr.message };
  }
  if (!jaAtivo && (pendente ?? []).length === 0) {
    const retrato = await retratoDeAssentos(db, payload.organization_id);
    if (!retrato) {
      return { ok: false, error: "internal_error", message: "Não consegui contar os assentos." };
    }
    if (!aindaCabe(retrato, 1)) {
      return {
        ok: false,
        error: "seat_limit_reached",
        message: "Esta empresa já usou todos os subusuários liberados.",
      };
    }
  }

  const nowIso = new Date().toISOString();
  const ficha = pendente?.[0];
  const perfil = {
    display_name: ficha?.full_name ?? null,
    phone: ficha?.phone ?? null,
    job_title: ficha?.job_title ?? null,
    address: ficha?.address ?? null,
  };

  if (existing?.id) {
    const { error: updErr } = await db
      .from("user_organizations")
      .update({
        role: payload.role,
        revoked_at: null,
        accepted_at: existing.revoked_at ? nowIso : (nowIso),
        updated_at: nowIso,
        ...perfil,
      })
      .eq("id", existing.id);
    if (updErr) return { ok: false, error: "internal_error", message: updErr.message };

    await audit({
      action: "member.accepted",
      actorUserId: user.id,
      organizationId: payload.organization_id,
      resourceType: "membership",
      resourceId: existing.id,
      metadata: { invite_id: payload.invite_id, role: payload.role, reactivated: !!existing.revoked_at },
    });
  } else {
    const { data: inserted, error: insErr } = await db
      .from("user_organizations")
      .insert({
        user_id: user.id,
        organization_id: payload.organization_id,
        role: payload.role,
        invited_at: new Date(payload.exp * 1000 - 24 * 60 * 60 * 1000).toISOString(),
        accepted_at: nowIso,
        ...perfil,
      })
      .select("id")
      .single();
    if (insErr) return { ok: false, error: "internal_error", message: insErr.message };

    await audit({
      action: "member.accepted",
      actorUserId: user.id,
      organizationId: payload.organization_id,
      resourceType: "membership",
      resourceId: inserted.id,
      metadata: { invite_id: payload.invite_id, role: payload.role },
    });
  }

  if ((pendente ?? []).length > 0) {
    await db
      .from("team_invites")
      .update({ accepted_at: nowIso })
      .eq("organization_id", payload.organization_id)
      .eq("email", inviteEmail)
      .is("accepted_at", null);
    const preset = pendente?.[0]?.preset ?? "papel";
    if (preset !== "papel") {
      const { aplicarPresetNoMembro } = await import("@/lib/auth/aplicar-preset");
      const bruto = pendente?.[0]?.funis;
      const itens = Array.isArray(bruto)
        ? bruto.filter(
            (item): item is { pipeline_id: string; pode_ver: boolean; pode_atender: boolean } =>
              Boolean(item) &&
              typeof item === "object" &&
              typeof (item as { pipeline_id?: unknown }).pipeline_id === "string",
          )
        : [];
      await aplicarPresetNoMembro(db, payload.organization_id, user.id, preset, {
        escopo: pendente?.[0]?.funil_escopo === "escolhidos" ? "escolhidos" : "todos",
        itens,
      });
    }
    if (ficha?.full_name) {
      const atual = (user.user_metadata?.full_name as string | undefined)?.trim();
      if (!atual) {
        await db.auth.admin.updateUserById(user.id, {
          user_metadata: { ...user.user_metadata, full_name: ficha.full_name },
        });
      }
    }
  }

  redirect("/app/inbox");
}
