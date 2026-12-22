/**
 * GET/PATCH /api/v1/team/[user_id]/acesso
 * O admin da empresa define módulos, nível e funis do subusuário.
 * O responsável não é recortado.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  MODULOS_DE_ACESSO,
  ehPresetDeAcesso,
  niveisDaFuncao,
  niveisDoPreset,
  type ModuloDeAcesso,
  type NivelDeAcesso,
} from "@/lib/auth/acesso";
import { PAPEIS_HUMANOS, type Role } from "@/lib/auth/types";
import { lerAcesso } from "@/lib/auth/ler-acesso";
import { retratoDeAssentos } from "@/lib/auth/ler-concessoes";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const nivelSchema = z.enum(["nenhum", "consulta", "opera"]);

const bodySchema = z
  .object({
    personalizado: z.boolean(),
    funil_escopo: z.enum(["todos", "escolhidos"]),
    niveis: z.record(z.string(), nivelSchema).optional(),
    funis: z
      .array(
        z.object({
          pipeline_id: z.string().uuid(),
          pode_ver: z.boolean(),
          pode_atender: z.boolean(),
        }),
      )
      .optional(),
    preset: z.string().optional(),
  })
  .strict();

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ user_id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { user_id: userId } = await params;
  const authz = await requireRole("admin", { requestId, resource: "team_access", concessao: "team.manage" });
  if (!authz.ok) return authz.response;

  const admin = createAdminClient();
  const assentos = await retratoDeAssentos(admin, authz.org.orgId);
  const retrato = await lerAcesso(admin, authz.org.orgId, userId);
  const [{ data: pipelines }, { data: membro }] = await Promise.all([
    admin
      .from("crm_pipelines")
      .select("id, name")
      .eq("organization_id", authz.org.orgId)
      .eq("is_archived", false)
      .order("name"),
    admin
      .from("user_organizations")
      .select("role")
      .eq("organization_id", authz.org.orgId)
      .eq("user_id", userId)
      .is("revoked_at", null)
      .maybeSingle(),
  ]);

  const papel = PAPEIS_HUMANOS.includes(membro?.role as Role) ? (membro?.role as Role) : null;
  const ehResponsavel = assentos?.responsavelUserId === userId;
  const niveis =
    retrato.personalizado || ehResponsavel || !papel ? retrato.niveis : niveisDaFuncao(papel);

  return ok(
    {
      ...retrato,
      niveis,
      role: papel,
      eh_responsavel: ehResponsavel,
      pipelines: pipelines ?? [],
    },
    { requestId },
  );
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ user_id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { user_id: userId } = await params;
  const authz = await requireRole("admin", { requestId, resource: "team_access", concessao: "team.manage" });
  if (!authz.ok) return authz.response;

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return fail("invalid_request", "Corpo não é JSON válido.", 400, { requestId });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return fail("validation_error", "Informe o acesso desta pessoa.", 400, {
      requestId,
      details: parsed.error.flatten(),
    });
  }

  if (userId === authz.user.id) {
    return fail("unprocessable_entity", "Você não altera o próprio acesso.", 422, { requestId });
  }

  const admin = createAdminClient();
  const assentos = await retratoDeAssentos(admin, authz.org.orgId);
  if (assentos?.responsavelUserId === userId) {
    return fail("unprocessable_entity", "O responsável da empresa não tem o acesso recortado.", 422, {
      requestId,
    });
  }

  const { data: membro } = await admin
    .from("user_organizations")
    .select("user_id")
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .maybeSingle();
  if (!membro) return fail("not_found", "Esta pessoa não está na empresa.", 404, { requestId });

  let niveis: Partial<Record<ModuloDeAcesso, NivelDeAcesso>> = {};
  if (parsed.data.preset && ehPresetDeAcesso(parsed.data.preset) && parsed.data.preset !== "papel") {
    niveis = niveisDoPreset(parsed.data.preset) ?? {};
  } else if (parsed.data.niveis) {
    for (const modulo of MODULOS_DE_ACESSO) {
      const nivel = parsed.data.niveis[modulo];
      if (nivel) niveis[modulo] = nivel;
    }
  }

  const personalizado = parsed.data.preset === "papel" ? false : parsed.data.personalizado;

  const { error: acessoErr } = await admin.from("member_access").upsert({
    organization_id: authz.org.orgId,
    user_id: userId,
    personalizado,
    funil_escopo: personalizado ? parsed.data.funil_escopo : "todos",
    updated_at: new Date().toISOString(),
  });
  if (acessoErr) return fail("internal_error", acessoErr.message, 500, { requestId });

  await admin
    .from("member_module_access")
    .delete()
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId);

  if (personalizado) {
    const linhas = MODULOS_DE_ACESSO.map((modulo) => ({
      organization_id: authz.org.orgId,
      user_id: userId,
      module_key: modulo,
      nivel: niveis[modulo] ?? "nenhum",
    }));
    const { error } = await admin.from("member_module_access").insert(linhas);
    if (error) return fail("internal_error", error.message, 500, { requestId });
  }

  await admin
    .from("user_pipeline_access")
    .delete()
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", userId);

  if (personalizado && parsed.data.funil_escopo === "escolhidos") {
    const pedidos = parsed.data.funis ?? [];
    const ids = pedidos.map((f) => f.pipeline_id);
    const { data: daEmpresa } = await admin
      .from("crm_pipelines")
      .select("id")
      .eq("organization_id", authz.org.orgId)
      .in("id", ids.length ? ids : ["00000000-0000-4000-8000-000000000000"]);
    const permitidos = new Set((daEmpresa ?? []).map((p) => p.id));
    const linhas = pedidos
      .filter((f) => permitidos.has(f.pipeline_id) && f.pode_ver)
      .map((f) => ({
        organization_id: authz.org.orgId,
        user_id: userId,
        pipeline_id: f.pipeline_id,
        pode_ver: true,
        pode_atender: f.pode_atender,
      }));
    if (linhas.length) {
      const { error } = await admin.from("user_pipeline_access").insert(linhas);
      if (error) return fail("internal_error", error.message, 500, { requestId });
    }
  }

  void audit({
    action: "member.access_changed",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "membership",
    resourceId: userId,
    requestId,
    metadata: {
      personalizado,
      funil_escopo: parsed.data.funil_escopo,
      preset: parsed.data.preset ?? null,
    },
  });

  const retrato = await lerAcesso(admin, authz.org.orgId, userId);
  return ok(retrato, { requestId });
}
